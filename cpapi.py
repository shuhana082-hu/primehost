"""PRIME HOST control panel backend (runs inside the agent process).
Login, one-time sign-in links from the billing site, and the /cp/api/* tools used by the panel pages."""
import base64, hashlib, hmac, http.client, json, os, re, secrets, subprocess, time, urllib.request

A = None            # the agent module (set by setup)
_used_sso = {}
_fails = {}
_mon = {}           # site -> list of [ts, code, ms]
_cache = {}
HANDLERS = {}


def setup(mod):
    global A
    A = mod
    mod.ROUTES['/account/password'] = k_password
    mod.ROUTES['/sso/create'] = k_sso_create


# ---------- passwords and tokens ----------
def hash_pw(pw):
    if not pw:
        return ''
    salt = secrets.token_hex(8)
    h = hashlib.pbkdf2_hmac('sha256', str(pw).encode(), salt.encode(), 120000).hex()
    return f'pbkdf2${salt}${h}'


def check_pw(stored, pw):
    try:
        _, salt, h = stored.split('$')
    except ValueError:
        return False
    x = hashlib.pbkdf2_hmac('sha256', str(pw).encode(), salt.encode(), 120000).hex()
    return hmac.compare_digest(x, h)


def _secret():
    return hashlib.sha256(('cp|' + A.KEY).encode()).digest()


def _vh(a):
    return hashlib.sha256((a.get('pw') or 'x').encode()).hexdigest()[:8]


def make_token(u, a, kind, ttl):
    payload = f"{u}|{int(time.time()) + ttl}|{kind}|{_vh(a)}|{secrets.token_hex(6)}"
    sig = hmac.new(_secret(), payload.encode(), hashlib.sha256).hexdigest()[:40]
    return base64.urlsafe_b64encode(payload.encode()).decode().rstrip('=') + '.' + sig


def read_token(tok, kind):
    try:
        b, sig = tok.split('.')
        payload = base64.urlsafe_b64decode(b + '=' * (-len(b) % 4)).decode()
        if not hmac.compare_digest(hmac.new(_secret(), payload.encode(), hashlib.sha256).hexdigest()[:40], sig):
            return None
        u, exp, k, vh, nonce = payload.split('|')
        if k != kind or int(exp) < time.time():
            return None
        a = A.STATE['accounts'].get(u)
        if not a or vh != _vh(a):
            return None
        return u, nonce
    except Exception:
        return None


def k_password(b):
    u = A.v_user(b.get('username'))
    pw = str(b.get('password', ''))
    if len(pw) < 6:
        raise A.Err('Password must be at least 6 characters')
    with A.LOCK:
        A.acct(u)['pw'] = hash_pw(pw)
        A.save_state()
    return {'ok': True}


def k_sso_create(b):
    u = A.v_user(b.get('username'))
    a = A.acct(u)
    return {'ok': True, 'token': make_token(u, a, 'sso', 90)}


def _throttle(key, limit=8, window=600):
    now = time.time()
    lst = [t for t in _fails.get(key, []) if now - t < window]
    _fails[key] = lst
    return len(lst) >= limit


def _record_login(a, ip):
    a['prev'] = a.get('cur')
    a['cur'] = {'ip': ip, 't': int(time.time())}
    A.save_state()


# ---------- HTTP entry ----------
def http_post(h, path):
    try:
        n = int(h.headers.get('content-length', '0'))
        if n < 0 or n > 16 * 1024 * 1024:
            return h.reply(413, {'error': 'too large'})
        body = json.loads(h.rfile.read(n) or b'{}')
        if not isinstance(body, dict):
            raise ValueError
    except Exception:
        return h.reply(400, {'ok': False, 'error': 'Bad request'})
    ip = (h.headers.get('x-real-ip') or h.client_address[0])[:45]
    proto = h.headers.get('x-forwarded-proto') or 'https'
    origin = f"{proto.split(',')[0].strip()}://{h.headers.get('host', 'localhost')}"
    try:
        if path == '/cp/login':
            u = str(body.get('username', '')).strip().lower()
            if _throttle('ip' + ip) or _throttle('u' + u):
                raise A.Err('Too many attempts. Try again in a few minutes.', 429)
            a = A.STATE['accounts'].get(u) if re.fullmatch(r'[a-z][a-z0-9]{2,15}', u) else None
            ok = bool(a and a.get('pw') and check_pw(a['pw'], body.get('password', '')))
            if not ok:
                _fails.setdefault('ip' + ip, []).append(time.time())
                _fails.setdefault('u' + u, []).append(time.time())
                raise A.Err('Wrong username or password', 401)
            with A.LOCK:
                _record_login(a, ip)
            return h.reply(200, {'ok': True, 'token': make_token(u, a, 'sess', 3 * 3600)})
        if path == '/cp/sso':
            if _throttle('ip' + ip, 20):
                raise A.Err('Too many attempts', 429)
            r = read_token(str(body.get('token', '')), 'sso')
            now = time.time()
            for k in [k for k, v in _used_sso.items() if v < now]:
                _used_sso.pop(k, None)
            if not r or r[1] in _used_sso:
                _fails.setdefault('ip' + ip, []).append(time.time())
                raise A.Err('This sign-in link has expired. Open the panel again from your dashboard.', 401)
            _used_sso[r[1]] = now + 600
            a = A.STATE['accounts'][r[0]]
            with A.LOCK:
                _record_login(a, ip)
            return h.reply(200, {'ok': True, 'token': make_token(r[0], a, 'sess', 3 * 3600)})
        if path.startswith('/cp/api/'):
            auth = h.headers.get('authorization', '')
            r = read_token(auth[7:], 'sess') if auth.startswith('Bearer ') else None
            if not r:
                return h.reply(401, {'ok': False, 'error': 'Session expired. Please sign in again.', 'auth': False})
            fn = HANDLERS.get(path[8:])
            if not fn:
                return h.reply(404, {'ok': False, 'error': 'Not found'})
            return h.reply(200, fn(r[0], body, {'ip': ip, 'origin': origin}))
        return h.reply(404, {'ok': False, 'error': 'Not found'})
    except A.Err as e:
        return h.reply(e.code, {'ok': False, 'error': e.msg})
    except Exception as e:
        print('cp error', path, repr(e), flush=True)
        return h.reply(500, {'ok': False, 'error': 'Server error'})


def api(name):
    def deco(f):
        HANDLERS[name] = f
        return f
    return deco


def S(u, b, key='site'):
    s = b.get(key)
    a = A.acct(u)
    if s not in a['sites']:
        raise A.Err('Site not found', 404)
    return s


def rel_ok(p, allow_empty=True):
    p = str(p or '').strip('/')
    if not allow_empty and not p:
        raise A.Err('Folder is required')
    if p and (not re.fullmatch(r'[A-Za-z0-9._\-]+(/[A-Za-z0-9._\-]+){0,5}', p) or '..' in p.split('/')):
        raise A.Err('Folder name can contain only letters, numbers, dot, dash and underscore')
    return p


# ---------- overview ----------
def _ver(cmd):
    if cmd in _cache:
        return _cache[cmd]
    try:
        r = subprocess.run(cmd.split(), capture_output=True, text=True, timeout=5)
        out = (r.stdout + r.stderr).strip().split('\n')[0]
    except Exception:
        out = '-'
    m = re.search(r'(\d+\.\d+(\.\d+)?)', out)
    _cache[cmd] = m.group(1) if m else out[:30]
    return _cache[cmd]


def _public_ip():
    if 'ip' in _cache and time.time() - _cache['ip_t'] < 3600:
        return _cache['ip']
    ip = '-'
    try:
        with urllib.request.urlopen('https://api.ipify.org', timeout=4) as r:
            x = r.read(40).decode().strip()
            if re.fullmatch(r'[0-9a-fA-F.:]+', x):
                ip = x
    except Exception:
        pass
    _cache['ip'], _cache['ip_t'] = ip, time.time()
    return ip


@api('me')
def c_me(u, b, ctx):
    a = A.acct(u)
    now = time.time()
    c = _cache.get('use_' + u)
    if not c or now - c[0] > 20:
        usage = A.fm(u, 'usage')['bytes']
        sizes = A.db_sizes(u) if a['dbs'] else {}
        c = (now, usage, sum(sizes.values()))
        _cache['use_' + u] = c
    prev = a.get('prev') or a.get('cur') or {}
    first = a['sites'][0] if a['sites'] else ''
    return {'ok': True, 'username': u, 'plan_name': a.get('plan_name') or 'Hosting', 'suspended': bool(a.get('suspended')),
            'primary': (f"{first}.{A.BASE_DOMAIN}" if A.BASE_DOMAIN else f"{ctx['origin'].split('://')[1]}/s/{first}/"), 'primary_url': (f"https://{first}.{A.BASE_DOMAIN}/" if A.BASE_DOMAIN else f"{ctx['origin']}/s/{first}/"),
            'ssl': ctx['origin'].startswith('https'), 'shared_ip': _public_ip(), 'home': A.home(u),
            'last_ip': prev.get('ip', '-'), 'last_t': prev.get('t', 0), 'theme': 'Prime Jupiter',
            'server': {'php': _ver('php -v'), 'db': _ver('mariadbd --version'), 'nginx': _ver('nginx -v'), 'os': 'Ubuntu 24.04'},
            'sites': a['sites'], 'max_sites': a['max_sites'], 'dbs': len(a['dbs']), 'max_dbs': a['max_dbs'],
            'disk_bytes': c[1], 'quota_mb': a['quota_mb'], 'db_bytes': c[2], 'origin': ctx['origin'],
            'has_base': bool(A.BASE_DOMAIN), 'base': A.BASE_DOMAIN, 'fw': a.get('fw', {})}


@api('password')
def c_password(u, b, ctx):
    a = A.acct(u)
    if not check_pw(a.get('pw', ''), b.get('old', '')):
        raise A.Err('Current password is wrong', 403)
    k_password({'username': u, 'password': b.get('new', '')})
    return {'ok': True, 'token': make_token(u, A.acct(u), 'sess', 3 * 3600)}


# ---------- files ----------
def _refresh_auto(u):
    try:
        with A.LOCK:
            a = A.acct(u)
            auto = [s for s, m in a.get('fw', {}).items() if m == 'auto' and s in a['sites']]
            if not auto:
                return
            now = {s: A.fw_mode(u, a, s) for s in auto}
            if now != a.get('fw_seen', {}):
                a['fw_seen'] = now
                A.apply_account(u)
                A.save_state()
    except Exception:
        pass


def _fm(op, fields, timeout=30):
    def h(u, b, ctx):
        kw = {k: b.get(k) for k in fields if k in b}
        r = A.fm(u, op, _timeout=timeout, **kw)
        if op in ('unzip', 'chunk', 'upload', 'write', 'mkdir', 'delete', 'rename'):
            _refresh_auto(u)
        return r
    return h


for _n, _f in (('list', ['path']), ('read', ['path']), ('write', ['path', 'content']), ('mkdir', ['path']), ('delete', ['path']),
               ('rename', ['path', 'new_name']), ('upload', ['path', 'name', 'b64']), ('chunk', ['path', 'name', 'b64', 'uid', 'index', 'offset', 'last']), ('download', ['path']), ('unzip', ['path']),
               ('du', ['path']), ('logs', []), ('backup', [])):
    HANDLERS['fm/' + _n] = _fm(_n, _f, 290 if _n == 'unzip' else 60 if _n in ('backup', 'du') else 40)


# ---------- sites ----------
@api('site/create')
def c_site_create(u, b, ctx):
    return A.h_site_create({'username': u, 'name': b.get('name')})


@api('site/delete')
def c_site_delete(u, b, ctx):
    r = A.h_site_delete({'username': u, 'name': b.get('name')})
    with A.LOCK:
        a = A.acct(u)
        a['redirects'] = [x for x in a.get('redirects', []) if x['site'] in a['sites']]
        a['dirpriv'] = [x for x in a.get('dirpriv', []) if x['site'] in a['sites']]
        A.apply_account(u)
        A.save_state()
    return r


@api('site/mode')
def c_site_mode(u, b, ctx):
    s = S(u, b)
    mode = b.get('mode')
    if mode not in ('standard', 'laravel', 'root', 'auto'):
        raise A.Err('Unknown mode')
    if mode != 'standard' and not A.BASE_DOMAIN:
        raise A.Err('Laravel mode needs the name.domain address, which is not enabled on this server', 400)
    if mode == 'laravel':
        try:
            A.fm(u, 'list', path=f'{s}/public')
        except A.Err:
            A.fm(u, 'mkdir', path=f'{s}/public')
    with A.LOCK:
        a = A.acct(u)
        fw = a.setdefault('fw', {})
        if mode == 'laravel':
            fw[s] = 'laravel'
        elif mode in ('root', 'auto'):
            fw[s] = mode
        else:
            fw.pop(s, None)
        A.apply_account(u)
        A.save_state()
    return {'ok': True, 'mode': mode}


# ---------- databases ----------
@api('db/list')
def c_db_list(u, b, ctx):
    r = A.h_db_list({'username': u})
    r['max'] = A.acct(u)['max_dbs']
    return r


@api('db/create')
def c_db_create(u, b, ctx):
    return A.h_db_create({'username': u, 'name': b.get('name')})


@api('db/delete')
def c_db_delete(u, b, ctx):
    return A.h_db_delete({'username': u, 'name': b.get('name')})


@api('db/password')
def c_db_password(u, b, ctx):
    return A.h_db_password({'username': u, 'name': b.get('name')})


def _dbrec(u, name):
    a = A.acct(u)
    for d in a['dbs']:
        if d['name'] == name:
            return d
    raise A.Err('Database not found', 404)


@api('db/dump')
def c_db_dump(u, b, ctx):
    d = _dbrec(u, b.get('name'))
    r = subprocess.run(['mysqldump', '--protocol=socket', '--single-transaction', '--skip-lock-tables', '--routines', d['db']],
                       capture_output=True, timeout=60)
    if r.returncode != 0:
        raise A.Err('Could not export this database')
    if len(r.stdout) > 10 * 1024 * 1024:
        raise A.Err('Database is too large to export here (limit 10 MB)')
    return {'ok': True, 'name': d['db'] + '.sql', 'b64': base64.b64encode(r.stdout).decode()}


@api('db/restore')
def c_db_restore(u, b, ctx):
    d = _dbrec(u, b.get('name'))
    if not d.get('pw'):
        raise A.Err('Reset this database password once, then try again')
    try:
        data = base64.b64decode(b.get('b64', ''))
    except Exception:
        raise A.Err('Bad file')
    if len(data) > 10 * 1024 * 1024:
        raise A.Err('File is too large (limit 10 MB)')
    env = {'PATH': '/usr/bin:/bin', 'MYSQL_PWD': d['pw']}
    r = subprocess.run(['mysql', '--protocol=socket', '-u', d['db'], d['db']], input=data, capture_output=True, env=env, timeout=120)
    if r.returncode != 0:
        raise A.Err('Import failed: ' + r.stderr.decode('utf-8', 'replace').strip().split('\n')[-1][:200])
    return {'ok': True}


# ---------- redirects ----------
@api('redirect/list')
def c_red_list(u, b, ctx):
    return {'ok': True, 'items': A.acct(u).get('redirects', [])}


@api('redirect/add')
def c_red_add(u, b, ctx):
    s = S(u, b)
    src, dst = str(b.get('src', '')).strip(), str(b.get('dst', '')).strip()
    code = 302 if int(b.get('code', 301)) == 302 else 301
    if not re.fullmatch(r'/[A-Za-z0-9._\-/]{1,100}', src) or '//' in src:
        raise A.Err('From path must start with / and use letters, numbers, dot, dash')
    if not (re.fullmatch(r'https?://[A-Za-z0-9.\-]+(:\d+)?(/[A-Za-z0-9._~\-/?=&%#+]*)?', dst) or re.fullmatch(r'/[A-Za-z0-9._\-/]{0,100}', dst)):
        raise A.Err('Destination must be a web address (https://...) or a path starting with /')
    with A.LOCK:
        a = A.acct(u)
        lst = a.setdefault('redirects', [])
        if len(lst) >= 100:
            raise A.Err('Redirect limit reached')
        if any(r['site'] == s and r['src'] == src for r in lst):
            raise A.Err('A redirect for this path already exists')
        lst.append({'site': s, 'src': src, 'dst': dst, 'code': code})
        A.apply_account(u)
        A.save_state()
    return {'ok': True}


@api('redirect/delete')
def c_red_del(u, b, ctx):
    with A.LOCK:
        a = A.acct(u)
        a['redirects'] = [r for r in a.get('redirects', []) if not (r['site'] == b.get('site') and r['src'] == b.get('src'))]
        A.apply_account(u)
        A.save_state()
    return {'ok': True}


# ---------- directory privacy ----------
def _ssha(pw):
    salt = os.urandom(8)
    return '{SSHA}' + base64.b64encode(hashlib.sha1(pw.encode() + salt).digest() + salt).decode()


@api('dirpriv/list')
def c_dp_list(u, b, ctx):
    return {'ok': True, 'items': [{'site': p['site'], 'path': p['path'], 'users': sorted(p['users'])} for p in A.acct(u).get('dirpriv', [])]}


@api('dirpriv/set')
def c_dp_set(u, b, ctx):
    s = S(u, b)
    p = rel_ok(b.get('path'), False)
    name, pw = str(b.get('user', '')), str(b.get('password', ''))
    if not re.fullmatch(r'[A-Za-z0-9_.\-]{2,30}', name):
        raise A.Err('User name: 2-30 letters, numbers, dot, dash or underscore')
    if len(pw) < 6 or len(pw) > 100:
        raise A.Err('Password must be at least 6 characters')
    A.fm(u, 'list', path=f'{s}/{p}')    # must be an existing folder
    with A.LOCK:
        a = A.acct(u)
        lst = a.setdefault('dirpriv', [])
        ent = next((x for x in lst if x['site'] == s and x['path'] == p), None)
        if not ent:
            if len(lst) >= 30:
                raise A.Err('Protected folder limit reached')
            ent = {'site': s, 'path': p, 'users': {}}
            lst.append(ent)
        if len(ent['users']) >= 20 and name not in ent['users']:
            raise A.Err('User limit reached for this folder')
        ent['users'][name] = _ssha(pw)
        A.apply_account(u)
        A.save_state()
    return {'ok': True}


@api('dirpriv/remove')
def c_dp_remove(u, b, ctx):
    with A.LOCK:
        a = A.acct(u)
        lst = a.get('dirpriv', [])
        for ent in list(lst):
            if ent['site'] == b.get('site') and ent['path'] == b.get('path'):
                if b.get('user'):
                    ent['users'].pop(b['user'], None)
                    if not ent['users']:
                        lst.remove(ent)
                else:
                    lst.remove(ent)
        A.apply_account(u)
        A.save_state()
    return {'ok': True}


# ---------- WordPress ----------
def _scan(u, marker):
    a = A.acct(u)
    found = []
    for s in a['sites']:
        try:
            top = A.fm(u, 'list', path=s)['items']
        except A.Err:
            continue
        if any(i['name'] == marker for i in top):
            found.append({'site': s, 'dir': ''})
        for i in top:
            if i['dir'] and i['name'] not in ('.git', 'wp-admin', 'wp-includes', 'wp-content') and not i['name'].startswith('.'):
                try:
                    sub = A.fm(u, 'list', path=f"{s}/{i['name']}")['items']
                except A.Err:
                    continue
                if any(x['name'] == marker for x in sub):
                    found.append({'site': s, 'dir': i['name']})
    return found[:30]


@api('wp/list')
def c_wp_list(u, b, ctx):
    return {'ok': True, 'items': _scan(u, 'wp-config.php'), 'origin': ctx['origin']}


@api('wp/install')
def c_wp_install(u, b, ctx):
    s = S(u, b)
    d = rel_ok(b.get('dir'))
    a = A.acct(u)
    if len(a['dbs']) >= a['max_dbs']:
        raise A.Err('WordPress needs one database. Your plan has no free database left.', 403)
    base = f'{s}/{d}' if d else s
    try:
        names = {i['name'] for i in A.fm(u, 'list', path=base)['items']}
    except A.Err:
        names = set()
    if names & {'wp-config.php', 'wp-load.php'}:
        raise A.Err('WordPress is already installed in this folder')
    if names - {'index.html'}:
        raise A.Err('Choose an empty folder or a new folder name (this folder already has files)')
    if 'index.html' in names:
        A.fm(u, 'delete', path=f'{base}/index.html')
    url = os.environ.get('WP_ZIP_URL', 'https://wordpress.org/latest.zip')
    A.fm(u, 'fetchzip', _timeout=150, url=url, path=base, strip=1)
    r = A.h_db_create({'username': u, 'name': 'wp' + secrets.token_hex(2)})
    keys = ('AUTH_KEY', 'SECURE_AUTH_KEY', 'LOGGED_IN_KEY', 'NONCE_KEY', 'AUTH_SALT', 'SECURE_AUTH_SALT', 'LOGGED_IN_SALT', 'NONCE_SALT')
    salts = '\n'.join(f"define('{k}', '{secrets.token_hex(32)}');" for k in keys)
    wpurl = (f"https://{s}.{A.BASE_DOMAIN}/" if A.BASE_DOMAIN else f"{ctx['origin']}/s/{s}/") + (d if d else '')
    wpurl = wpurl.rstrip('/')
    cfg = f"""<?php
if (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') {{ $_SERVER['HTTPS'] = 'on'; }}
define('WP_HOME', '{wpurl}');
define('WP_SITEURL', '{wpurl}');
define('DB_NAME', '{r['db']}');
define('DB_USER', '{r['user']}');
define('DB_PASSWORD', '{r['password']}');
define('DB_HOST', 'localhost');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
{salts}
$table_prefix = 'wp_';
define('WP_DEBUG', false);
define('FS_METHOD', 'direct');
define('DISALLOW_FILE_EDIT', true);
if ( ! defined('ABSPATH') ) {{ define('ABSPATH', __DIR__ . '/'); }}
require_once ABSPATH . 'wp-settings.php';
"""
    A.fm(u, 'write', path=f'{base}/wp-config.php', content=cfg)
    return {'ok': True, 'url': (f"https://{s}.{A.BASE_DOMAIN}/" if A.BASE_DOMAIN else f"{ctx['origin']}/s/{s}/") + f"{d + '/' if d else ''}wp-admin/install.php", 'db': r['db']}


# ---------- git ----------
@api('git/list')
def c_git_list(u, b, ctx):
    return {'ok': True, 'items': _scan(u, '.git')}


@api('git/clone')
def c_git_clone(u, b, ctx):
    s = S(u, b)
    d = rel_ok(b.get('dir'))
    return A.fm(u, 'git', _timeout=120, action='clone', url=str(b.get('url', '')).strip(), path=f'{s}/{d}' if d else s)


@api('git/pull')
def c_git_pull(u, b, ctx):
    s = S(u, b)
    d = rel_ok(b.get('dir'))
    return A.fm(u, 'git', _timeout=120, action='pull', path=f'{s}/{d}' if d else s)


# ---------- site quality monitoring ----------
def _probe(s):
    t = time.time()
    try:
        c = http.client.HTTPConnection('127.0.0.1', int(A.PUBLIC_PORT), timeout=10)
        c.request('GET', f'/s/{s}/', headers={'User-Agent': 'prime-monitor'})
        r = c.getresponse()
        r.read(200000)
        code = r.status
        c.close()
    except Exception:
        code = 0
    ms = int((time.time() - t) * 1000)
    lst = _mon.setdefault(s, [])
    lst.append([int(t), code, ms])
    del lst[:-288]


def monitor_loop():
    time.sleep(20)
    while True:
        try:
            for u, a in list(A.STATE['accounts'].items()):
                if a.get('suspended'):
                    continue
                for s in list(a['sites']):
                    _probe(s)
        except Exception as e:
            print('monitor error', repr(e), flush=True)
        time.sleep(300)


@api('monitor/get')
def c_mon_get(u, b, ctx):
    a = A.acct(u)
    out = []
    for s in a['sites']:
        if b.get('check') and not a.get('suspended'):
            _probe(s)
        lst = _mon.get(s, [])
        ok = [x for x in lst if 200 <= x[1] < 400]
        out.append({'site': s, 'samples': lst[-48:], 'uptime': round(100 * len(ok) / len(lst), 1) if lst else None,
                    'avg_ms': int(sum(x[2] for x in ok) / len(ok)) if ok else None, 'last': lst[-1] if lst else None})
    return {'ok': True, 'items': out}


# ---------- SEO ----------
def _get(s, path):
    c = http.client.HTTPConnection('127.0.0.1', int(A.PUBLIC_PORT), timeout=10)
    t = time.time()
    c.request('GET', f'/s/{s}/{path}', headers={'User-Agent': 'prime-seo'})
    r = c.getresponse()
    body = r.read(500000).decode('utf-8', 'replace')
    c.close()
    return r.status, body, int((time.time() - t) * 1000)


@api('seo/analyze')
def c_seo(u, b, ctx):
    s = S(u, b)
    code, html, ms = _get(s, '')
    checks = []

    def add(key, ok, detail):
        checks.append({'key': key, 'ok': bool(ok), 'detail': detail})
    add('Page loads', 200 <= code < 300, f'HTTP {code}, {ms} ms')
    m = re.search(r'<title[^>]*>(.*?)</title>', html, re.I | re.S)
    title = (m.group(1).strip() if m else '')
    add('Page title', 10 <= len(title) <= 70, f'{len(title)} characters (best: 10 to 70)' if title else 'Missing')
    m = re.search(r'<meta[^>]+name=["\']description["\'][^>]*content=["\']([^"\']*)', html, re.I)
    d = m.group(1) if m else ''
    add('Meta description', 50 <= len(d) <= 170, f'{len(d)} characters (best: 50 to 170)' if d else 'Missing')
    h1 = len(re.findall(r'<h1[\s>]', html, re.I))
    add('One main heading (H1)', h1 == 1, f'{h1} found')
    add('Mobile viewport', bool(re.search(r'<meta[^>]+name=["\']viewport', html, re.I)), 'Needed for phones')
    add('Language set', bool(re.search(r'<html[^>]+lang=', html, re.I)), 'html lang attribute')
    imgs = re.findall(r'<img\b[^>]*>', html, re.I)
    noalt = [i for i in imgs if not re.search(r'\balt=["\'][^"\']+', i, re.I)]
    add('Images have alt text', not noalt, f'{len(noalt)} of {len(imgs)} images missing alt' if imgs else 'No images')
    add('Fast response', ms < 1500, f'{ms} ms')
    rc, _, _ = _get(s, 'robots.txt')
    add('robots.txt', rc == 200, 'Found' if rc == 200 else 'Not found (use Generate)')
    sc, _, _ = _get(s, 'sitemap.xml')
    add('sitemap.xml', sc == 200, 'Found' if sc == 200 else 'Not found (use Generate)')
    score = int(100 * sum(1 for c in checks if c['ok']) / len(checks))
    return {'ok': True, 'score': score, 'checks': checks, 'title': title}


@api('seo/generate')
def c_seo_gen(u, b, ctx):
    s = S(u, b)
    base = f"https://{s}.{A.BASE_DOMAIN}/" if A.BASE_DOMAIN else f"{ctx['origin']}/s/{s}/"
    pages = []

    def walk(rel, depth):
        try:
            items = A.fm(u, 'list', path=f'{s}/{rel}' if rel else s)['items']
        except A.Err:
            return
        for i in items:
            if i['name'].startswith('.') or len(pages) >= 200:
                continue
            p = f'{rel}/{i["name"]}' if rel else i['name']
            if i['dir'] and depth < 2 and i['name'] not in ('wp-admin', 'wp-includes', 'wp-content', 'vendor', 'node_modules'):
                walk(p, depth + 1)
            elif re.search(r'\.(html?|php)$', i['name'], re.I) and not i['name'].startswith(('wp-', 'config')):
                pages.append(p)
    walk('', 0)
    urls = []
    for p in pages:
        if p.lower() in ('index.html', 'index.htm', 'index.php'):
            urls.append(base)
        elif re.search(r'/index\.(html?|php)$', p, re.I):
            urls.append(base + p.rsplit('/', 1)[0] + '/')
        else:
            urls.append(base + p)
    urls = sorted(set(urls)) or [base]
    esc = lambda x: x.replace('&', '&amp;').replace('<', '&lt;')
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(
        f'  <url><loc>{esc(x)}</loc></url>\n' for x in urls) + '</urlset>\n'
    A.fm(u, 'write', path=f'{s}/sitemap.xml', content=xml)
    A.fm(u, 'write', path=f'{s}/robots.txt', content=f'User-agent: *\nAllow: /\n\nSitemap: {base}sitemap.xml\n')
    return {'ok': True, 'urls': len(urls)}
