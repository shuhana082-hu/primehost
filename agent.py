"""FG TM HOSTING - server agent.
Creates real hosting accounts on this server: a Linux user, a PHP-FPM pool, Nginx routes, MariaDB databases.
The control panel (Cloudflare) talks to it over HTTPS with a secret key. Runs as root; every file operation
is done by a child process running as the account's own user."""
import cpapi, hashlib, hmac, json, os, pwd, re, resource, secrets, shutil, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = os.environ.get('HOST_KEY', '')
PORT = int(os.environ.get('AGENT_PORT', '10001'))
ROOT = os.environ.get('HOSTING_ROOT', '/srv/hosting').rstrip('/')
BASE_DOMAIN = os.environ.get('BASE_DOMAIN', '').strip().lower()
PUBLIC_PORT = os.environ.get('PORT', '10000')
NGX_PATHS = os.environ.get('NGX_PATHS', '/etc/nginx/hosting.d/paths')
NGX_HOSTS = os.environ.get('NGX_HOSTS', '/etc/nginx/hosting.d/hosts')
FPM_POOLS = os.environ.get('FPM_POOLS', '/etc/php/8.3/fpm/pool.d')
FPM_SOCK_DIR = os.environ.get('FPM_SOCK_DIR', '/run/php-hosting')
FPM_PID = os.environ.get('FPM_PID', '/run/php/php8.3-fpm.pid')
NGX_PID = os.environ.get('NGX_PID', '/run/nginx.pid')
FMWORKER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fmworker.py')
STATE_FILE = os.path.join(ROOT, '.agent', 'state.json')
WWW_GID = pwd.getpwnam('www-data').pw_gid if 'www-data' in [u.pw_name for u in pwd.getpwall()] else 33

RESERVED = {'s', 'www', 'admin', 'agent', 'adminer', 'api', 'mail', 'ftp', 'cpanel', 'panel', 'server', 'static', 'assets', 'root', 'health', 'hosting', 'login', 'support', 'dev', 'localhost'}
LOCK = threading.RLock()
FM_SLOTS = threading.Semaphore(6)
STATE = {'next_uid': 40000, 'accounts': {}}
_reload_flag = {'ngx': False, 'fpm': False}


class Err(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.msg, self.code = msg, code


# ---------- state ----------
def load_state():
    try:
        with open(STATE_FILE, encoding='utf-8') as f:
            d = json.load(f)
        if isinstance(d.get('accounts'), dict):
            STATE.update(d)
    except Exception:
        pass


def save_state():
    os.makedirs(os.path.dirname(STATE_FILE), exist_ok=True)
    tmp = STATE_FILE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(STATE, f)
    os.chmod(tmp, 0o600)
    os.replace(tmp, STATE_FILE)


# ---------- validation ----------
def v_user(u):
    if not isinstance(u, str) or not re.fullmatch(r'[a-z][a-z0-9]{2,15}', u):
        raise Err('Invalid username')
    return u


def v_site(n):
    if not isinstance(n, str) or not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,28}[a-z0-9]', n) or '--' in n:
        raise Err('Site name must be 2 to 30 letters, numbers or hyphens')
    if n in RESERVED:
        raise Err('This name is reserved')
    return n


def v_dbname(n):
    if not isinstance(n, str) or not re.fullmatch(r'[a-z0-9]{1,16}', n):
        raise Err('Database name: 1 to 16 lowercase letters or numbers')
    return n


def alloc_uid():
    while True:
        n = STATE['next_uid']
        STATE['next_uid'] += 1
        try:
            pwd.getpwuid(n)
            continue
        except KeyError:
            pass
        try:
            import grp
            grp.getgrgid(n)
            continue
        except KeyError:
            return n


def acct(u):
    a = STATE['accounts'].get(v_user(u))
    if not a:
        raise Err('No such account', 404)
    return a


def unix(u):
    return 'h_' + u


def home(u):
    return f'{ROOT}/{u}'


# ---------- system helpers ----------
def sh(cmd, check=True, input=None, timeout=30):
    r = subprocess.run(cmd, capture_output=True, text=True, input=input, timeout=timeout)
    if check and r.returncode != 0:
        raise Err('Server command failed: ' + (r.stderr.strip().split('\n')[-1][:200] or cmd[0]), 500)
    return r


def mysql(sql, check=True):
    return sh(['mysql', '--protocol=socket', '-N', '-B', '-e', sql], check=check)


def schedule_reload(kind):
    _reload_flag[kind] = True


def do_reloads():
    if _reload_flag['fpm']:
        _reload_flag['fpm'] = False
        try:
            with open(FPM_PID) as f:
                os.kill(int(f.read().strip()), 12)  # SIGUSR2: graceful reload
        except Exception:
            pass
    if _reload_flag['ngx']:
        _reload_flag['ngx'] = False
        r = subprocess.run(['nginx', '-t'], capture_output=True, text=True)
        if r.returncode == 0:
            try:
                with open(NGX_PID) as f:
                    os.kill(int(f.read().strip()), 1)  # SIGHUP
            except Exception:
                pass
        else:
            print('nginx config test failed:', r.stderr[-300:], flush=True)


def reload_worker():
    while True:
        time.sleep(1)
        with LOCK:
            try:
                do_reloads()
            except Exception as e:
                print('reload error', e, flush=True)


# ---------- account provisioning ----------
DEFAULT_INDEX = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(name)s</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e8ecff;font-family:system-ui,sans-serif}
.c{text-align:center;padding:32px}h1{font-size:30px;margin:0 0 10px}p{color:#9aa4d0;margin:0}.b{display:inline-block;margin-top:18px;padding:6px 14px;border:1px solid #2b3566;border-radius:99px;font-size:13px;color:#8fa0ff}</style></head>
<body><div class="c"><h1>%(name)s</h1><p>This site is live. Upload your files from the control panel to replace this page.</p><span class="b">Hosted on FG TM HOSTING</span></div></body></html>
"""


def site_dir(u, n):
    return f'{home(u)}/{n}'


def ensure_unix(u, uid):
    name = unix(u)
    try:
        uid = pwd.getpwnam(name).pw_uid
        STATE['accounts'][u]['uid'] = uid
    except KeyError:
        sh(['groupadd', '-g', str(uid), name], check=False)
        try:
            pw_g = __import__('grp').getgrnam(name)
        except KeyError:
            sh(['groupadd', name])
        sh(['useradd', '-u', str(uid), '-g', name, '-M', '-d', home(u), '-s', '/usr/sbin/nologin', name])
    os.makedirs(home(u), exist_ok=True)
    for sub in ('.tmp', '.sessions', '.logs'):
        os.makedirs(f'{home(u)}/{sub}', exist_ok=True)
        os.chmod(f'{home(u)}/{sub}', 0o700)
    gid = pwd.getpwnam(name).pw_gid
    os.chown(home(u), uid, WWW_GID)
    os.chmod(home(u), 0o710)
    for sub in ('.tmp', '.sessions', '.logs'):
        os.chown(f'{home(u)}/{sub}', uid, gid)


def write_atomic(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(text)
    os.replace(tmp, path)


def pool_conf(u, a):
    n, h = unix(u), home(u)
    return f"""[{n}]
user = {n}
group = {n}
listen = {FPM_SOCK_DIR}/{n}.sock
listen.owner = www-data
listen.group = www-data
listen.mode = 0660
pm = ondemand
pm.max_children = 4
pm.process_idle_timeout = 10s
pm.max_requests = 300
request_terminate_timeout = 30s
chdir = /
security.limit_extensions = .php
php_admin_value[open_basedir] = {h}/:/usr/share/php/:/usr/share/zoneinfo/
php_admin_value[upload_tmp_dir] = {h}/.tmp
php_admin_value[sys_temp_dir] = {h}/.tmp
php_admin_value[session.save_path] = {h}/.sessions
php_admin_value[error_log] = {h}/.logs/php_error.log
php_admin_flag[log_errors] = on
php_admin_flag[display_errors] = off
php_admin_value[memory_limit] = 96M
php_admin_value[max_execution_time] = 30
php_admin_value[default_socket_timeout] = 10
php_admin_value[mysqli.connect_timeout] = 5
php_admin_value[upload_max_filesize] = 32M
php_admin_value[post_max_size] = 34M
php_admin_flag[allow_url_include] = off
php_admin_value[disable_functions] = exec,passthru,shell_exec,system,proc_open,popen,pcntl_exec,pcntl_fork,pcntl_signal,dl,symlink,link,posix_kill,posix_setuid,posix_setgid,posix_mkfifo,proc_nice,proc_terminate,proc_get_status,show_source,highlight_file,ini_alter,ini_restore,putenv
"""


def php_block(u, root_expr, script_prefix, split_regex):
    n = unix(u)
    return f"""fastcgi_split_path_info {split_regex};
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME {root_expr}/$fastcgi_script_name;
        fastcgi_param SCRIPT_NAME {script_prefix}$fastcgi_script_name;
        fastcgi_param PATH_INFO $fastcgi_path_info;
        fastcgi_param DOCUMENT_ROOT {root_expr};
        fastcgi_param HTTPS $fwd_https;
        fastcgi_param REQUEST_SCHEME $fwd_scheme;
        fastcgi_pass unix:{FPM_SOCK_DIR}/{n}.sock;
        fastcgi_read_timeout 35s;
"""


def site_loc(u, a, s, rel, d):
    """Path-mode location for a site folder (rel='' for the whole site, else a protected sub folder)."""
    prefix = f'/s/{s}/' + (rel + '/' if rel else '')
    dd = d + ('/' + rel if rel else '')
    auth = ''
    if rel:
        auth = f'    auth_basic "Restricted area";\n    auth_basic_user_file {htpasswd_file(u, s, rel)};\n'
    rx = '^' + re.escape(prefix) + r'(.+?\.php)(/.*)?$'
    return f"""location ^~ {prefix} {{
    alias {dd}/;
    index index.php index.html index.htm;
{auth}    location ~ /\\.(?!well-known) {{ deny all; }}
    location ~ {rx} {{
        {php_block(u, dd, prefix, rx)}    }}
}}
"""


def htpasswd_file(u, s, rel):
    return f"{ROOT}/.agent/htpasswd/{u}_{hashlib.sha1((s + '/' + rel).encode()).hexdigest()[:12]}"


def redirects_for(a, s):
    return [r for r in a.get('redirects', []) if r['site'] == s]


def fw_mode(u, a, s):
    """'laravel' (public folder), 'root' (index.php at the site root + blocked folders) or None (standard).
    'auto' looks at where index.php really is."""
    m = a.get('fw', {}).get(s)
    if m != 'auto':
        return m or None
    d = site_dir(u, s)
    if os.path.isfile(f'{d}/public/index.php') and not os.path.isfile(f'{d}/index.php'):
        return 'laravel'
    if os.path.isfile(f'{d}/index.php') and any(os.path.isdir(f'{d}/{x}') for x in ('app', 'system', 'vendor', 'writable', 'routes', 'bootstrap')):
        return 'root'
    return None


def nginx_paths_conf(u, a):
    out = []
    for s in a['sites']:
        d = site_dir(u, s)
        if a.get('suspended'):
            out.append(f"location ^~ /s/{s}/ {{ return 503 'This site is suspended.'; add_header Content-Type text/plain; }}\n"
                       f"location = /s/{s} {{ return 301 /s/{s}/; }}\n")
            continue
        if fw_mode(u, a, s) and BASE_DOMAIN:
            out.append(f"location ^~ /s/{s}/ {{ default_type text/plain; return 404 'This site runs at https://{s}.{BASE_DOMAIN}/'; }}\n"
                       f"location = /s/{s} {{ return 301 /s/{s}/; }}\n")
            continue
        out.append(f"location = /s/{s} {{ return 301 /s/{s}/; }}\n")
        for r in redirects_for(a, s):
            dst = r['dst'] if not r['dst'].startswith('/') else f'/s/{s}' + r['dst']
            out.append(f"location = /s/{s}{r['src']} {{ return {r['code']} {dst}; }}\n")
        out.append(site_loc(u, a, s, '', d))
        for p in a.get('dirpriv', []):
            if p['site'] == s and os.path.isdir(f"{d}/{p['path']}"):
                out.append(site_loc(u, a, s, p['path'], d))
    return ''.join(out)


def nginx_hosts_conf(u, a):
    if not BASE_DOMAIN or a.get('suspended'):
        return ''
    out = []
    for s in a['sites']:
        d = site_dir(u, s)
        fwm = fw_mode(u, a, s)
        if fwm:
            pub = d + '/public' if fwm == 'laravel' else d
            block = ''
            if fwm == 'root':
                block = (r"    location ~* ^/(app|system|writable|vendor|routes|tests|database|storage|bootstrap|config|resources|node_modules|\.git)(/|$) { return 404; }" + "\n"
                         "    location ~ ^/(composer\\.(json|lock)|artisan|spark|phpunit\\.xml.*|package(-lock)?\\.json)$ { return 404; }\n")
                php = f"""    location = /index.php {{
        {php_block(u, pub, '/', '^(.+?\\.php)(/.*)?$')}    }}
    location ~ \\.php$ {{ return 404; }}
"""
            else:
                php = f"""    location ~ \\.php$ {{
        {php_block(u, pub, '/', '^(.+?\\.php)(/.*)?$')}    }}
"""
            out.append(f"""server {{
    listen {PUBLIC_PORT};
    listen 127.0.0.1:10002;
    server_name {s}.{BASE_DOMAIN};
    root {pub};
    index index.php index.html;
    client_max_body_size 40m;
{block}    location / {{ try_files $uri $uri/ /index.php?$query_string; }}
    location ~ /\\.(?!well-known) {{ deny all; }}
{php}}}
""")
            continue
        reds = ''.join(f"    location = {r['src']} {{ return {r['code']} {r['dst']}; }}\n" for r in redirects_for(a, s))
        priv = ''
        for p in a.get('dirpriv', []):
            if p['site'] == s and os.path.isdir(f"{d}/{p['path']}"):
                priv += f"""    location ^~ /{p['path']}/ {{
        auth_basic "Restricted area";
        auth_basic_user_file {htpasswd_file(u, s, p['path'])};
        try_files $uri $uri/ =404;
        location ~ \\.php$ {{
            {php_block(u, d, '/', '^(.+?\\.php)(/.*)?$')}        }}
    }}
"""
        out.append(f"""server {{
    listen {PUBLIC_PORT};
    listen 127.0.0.1:10002;
    server_name {s}.{BASE_DOMAIN};
    root {d};
    index index.php index.html index.htm;
{reds}{priv}    location / {{ try_files $uri $uri/ =404; }}
    location ~ /\\.(?!well-known) {{ deny all; }}
    location ~ \\.php$ {{
        {php_block(u, d, '/', '^(.+?\\.php)(/.*)?$')}    }}
}}
""")
    return ''.join(out)


def apply_account(u):
    a = acct(u)
    ensure_unix(u, a['uid'])
    for s in a['sites']:
        d = site_dir(u, s)
        if not os.path.isdir(d):
            os.makedirs(d, exist_ok=True)
            with open(f'{d}/index.html', 'w', encoding='utf-8') as f:
                f.write(DEFAULT_INDEX % {'name': s})
            sh(['chown', '-R', f'{unix(u)}:{unix(u)}', d])
            os.chmod(d, 0o755)
    os.makedirs(FPM_SOCK_DIR, exist_ok=True)
    pool = f'{FPM_POOLS}/{unix(u)}.conf'
    if a.get('suspended'):
        if os.path.exists(pool):
            os.remove(pool)
    else:
        write_atomic(pool, pool_conf(u, a))
    os.makedirs(f'{ROOT}/.agent/htpasswd', exist_ok=True)
    os.chmod(f'{ROOT}/.agent', 0o711)
    os.chmod(f'{ROOT}/.agent/htpasswd', 0o750)
    try:
        os.chown(f'{ROOT}/.agent/htpasswd', 0, WWW_GID)
    except OSError:
        pass
    for p in a.get('dirpriv', []):
        hp = htpasswd_file(u, p['site'], p['path'])
        write_atomic(hp, ''.join(f'{n}:{h}\n' for n, h in p['users'].items()))
        os.chmod(hp, 0o640)
        try:
            os.chown(hp, 0, WWW_GID)
        except OSError:
            pass
    write_atomic(f'{NGX_PATHS}/{unix(u)}.conf', nginx_paths_conf(u, a))
    write_atomic(f'{NGX_HOSTS}/{unix(u)}.conf', nginx_hosts_conf(u, a))
    schedule_reload('fpm')
    schedule_reload('ngx')


def remove_account(u):
    a = acct(u)
    for d in a.get('dbs', []):
        drop_db(d['db'])
    for p in (f'{FPM_POOLS}/{unix(u)}.conf', f'{NGX_PATHS}/{unix(u)}.conf', f'{NGX_HOSTS}/{unix(u)}.conf'):
        if os.path.exists(p):
            os.remove(p)
    schedule_reload('fpm')
    schedule_reload('ngx')
    sh(['pkill', '-KILL', '-u', unix(u)], check=False)
    sh(['userdel', unix(u)], check=False)
    sh(['groupdel', unix(u)], check=False)
    shutil.rmtree(home(u), ignore_errors=True)
    del STATE['accounts'][u]
    save_state()


# ---------- databases ----------
def drop_db(db):
    mysql(f"DROP DATABASE IF EXISTS `{db}`", check=False)
    mysql(f"DROP USER IF EXISTS '{db}'@'localhost'", check=False)


def new_password():
    return secrets.token_urlsafe(24).replace('-', 'x').replace('_', 'y')[:24]


def db_sizes(prefix):
    r = mysql(f"SELECT table_schema, COALESCE(SUM(data_length+index_length),0) FROM information_schema.tables WHERE table_schema LIKE '{prefix}\\_%' GROUP BY table_schema", check=False)
    out = {}
    for line in r.stdout.splitlines():
        p = line.split('\t')
        if len(p) == 2:
            out[p[0]] = int(float(p[1]))
    return out


# ---------- file ops (as the account user) ----------
def fm(u, op, _timeout=30, **kw):
    a = acct(u)
    if a.get('suspended') and op not in ('usage',):
        raise Err('Account is suspended', 403)
    uid = a['uid']
    gid = pwd.getpwnam(unix(u)).pw_gid
    req = {'op': op, 'root': home(u), 'quota': int(a.get('quota_mb', 0)) * 1024 * 1024, 'protect_sites': a['sites']}
    req.update(kw)

    def drop():
        os.setgroups([])
        os.setgid(gid)
        os.setuid(uid)
        resource.setrlimit(resource.RLIMIT_AS, (768 * 1024 * 1024, 768 * 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_CPU, (240, 240))
        resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))
        resource.setrlimit(resource.RLIMIT_FSIZE, (2048 * 1024 * 1024, 2048 * 1024 * 1024))
        os.umask(0o022)

    with FM_SLOTS:
        try:
            r = subprocess.run([sys.executable, FMWORKER], input=json.dumps(req), capture_output=True, text=True,
                               timeout=_timeout, preexec_fn=drop if os.geteuid() == 0 else None, cwd='/')
        except subprocess.TimeoutExpired:
            raise Err('The file operation took too long', 504)
    try:
        res = json.loads(r.stdout.strip().split('\n')[-1])
    except Exception:
        raise Err('File operation failed', 500)
    if not res.get('ok'):
        raise Err(res.get('error', 'File operation failed'))
    return res


# ---------- API handlers ----------
def h_account_create(b):
    u = v_user(b.get('username'))
    with LOCK:
        if u in STATE['accounts']:
            raise Err('Username already exists', 409)
        a = {'uid': alloc_uid(), 'quota_mb': max(1, int(b.get('quota_mb', 1024))), 'max_sites': max(1, int(b.get('max_sites', 1))),
             'max_dbs': max(0, int(b.get('max_dbs', 0))), 'suspended': False, 'sites': [], 'dbs': [], 'created': int(time.time()),
             'plan_name': str(b.get('plan_name', ''))[:40], 'pw': cpapi.hash_pw(b.get('password'))}
        first = v_site(b.get('site'))
        a['sites'].append(first)
        STATE['accounts'][u] = a
        try:
            apply_account(u)
        except Exception:
            STATE['accounts'].pop(u, None)
            raise
        save_state()
    return {'ok': True}


def h_account_ensure(b):
    """Recreate an account that the server forgot (for example after a restart on a free plan)."""
    u = v_user(b.get('username'))
    with LOCK:
        if u not in STATE['accounts']:
            sites = [v_site(s) for s in (b.get('sites') or [])][:50]
            a = {'uid': alloc_uid(), 'quota_mb': max(1, int(b.get('quota_mb', 1024))), 'max_sites': max(1, int(b.get('max_sites', 1))),
                 'max_dbs': max(0, int(b.get('max_dbs', 0))), 'suspended': bool(b.get('suspended')), 'sites': sites, 'dbs': [], 'created': int(time.time()),
                 'plan_name': str(b.get('plan_name', ''))[:40], 'pw': cpapi.hash_pw(b.get('password'))}
            STATE['accounts'][u] = a
            apply_account(u)
            save_state()
            return {'ok': True, 'recreated': True}
    return {'ok': True, 'recreated': False}


def h_account_limits(b):
    u = v_user(b.get('username'))
    with LOCK:
        a = acct(u)
        for k in ('quota_mb', 'max_sites', 'max_dbs'):
            if k in b:
                a[k] = max(0, int(b[k]))
        if 'plan_name' in b:
            a['plan_name'] = str(b['plan_name'])[:40]
        save_state()
    return {'ok': True}


def h_account_suspend(b):
    u = v_user(b.get('username'))
    with LOCK:
        a = acct(u)
        a['suspended'] = bool(b.get('suspended', True))
        apply_account(u)
        if a['suspended']:
            sh(['pkill', '-KILL', '-u', unix(u)], check=False)
        save_state()
    return {'ok': True}


def h_account_delete(b):
    with LOCK:
        remove_account(v_user(b.get('username')))
    return {'ok': True}


def h_account_usage(b):
    u = v_user(b.get('username'))
    a = acct(u)
    used = fm(u, 'usage')['bytes']
    sizes = db_sizes(f'{u}') if a['dbs'] else {}
    return {'ok': True, 'disk_bytes': used, 'quota_mb': a['quota_mb'], 'sites': a['sites'], 'dbs': len(a['dbs']),
            'db_bytes': sum(sizes.values()), 'suspended': bool(a.get('suspended'))}


def h_site_create(b):
    u, n = v_user(b.get('username')), v_site(b.get('name'))
    with LOCK:
        a = acct(u)
        if n in a['sites']:
            raise Err('You already have this site', 409)
        if any(n in x['sites'] for x in STATE['accounts'].values()):
            raise Err('This site name is already taken', 409)
        if len(a['sites']) >= a['max_sites']:
            raise Err('Your plan allows only %d sites' % a['max_sites'], 403)
        a['sites'].append(n)
        apply_account(u)
        save_state()
    return {'ok': True}


def h_site_delete(b):
    u, n = v_user(b.get('username')), v_site(b.get('name'))
    with LOCK:
        a = acct(u)
        if n not in a['sites']:
            raise Err('Site not found', 404)
        if len(a['sites']) <= 1:
            raise Err('You cannot delete your last site')
        a['sites'].remove(n)
        a.get('fw', {}).pop(n, None)
        shutil.rmtree(site_dir(u, n), ignore_errors=True)
        apply_account(u)
        save_state()
    return {'ok': True}


def h_site_available(b):
    n = v_site(b.get('name'))
    taken = any(n in x['sites'] for x in STATE['accounts'].values())
    return {'ok': True, 'available': not taken}


def h_db_create(b):
    u, n = v_user(b.get('username')), v_dbname(b.get('name'))
    with LOCK:
        a = acct(u)
        if len(a['dbs']) >= a['max_dbs']:
            raise Err('Your plan allows only %d databases' % a['max_dbs'], 403)
        db = f'{u}_{n}'
        if any(d['db'] == db for d in a['dbs']):
            raise Err('Database name already used', 409)
        pw = new_password()
        mysql(f"CREATE DATABASE `{db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
        try:
            mysql(f"CREATE USER '{db}'@'localhost' IDENTIFIED BY '{pw}' WITH MAX_USER_CONNECTIONS 8")
            mysql(f"GRANT ALL PRIVILEGES ON `{db}`.* TO '{db}'@'localhost'")
        except Exception:
            drop_db(db)
            raise
        a['dbs'].append({'db': db, 'name': n, 'pw': pw})
        save_state()
    return {'ok': True, 'db': db, 'user': db, 'password': pw, 'host': 'localhost'}


def h_db_list(b):
    u = v_user(b.get('username'))
    a = acct(u)
    sizes = db_sizes(u)
    return {'ok': True, 'dbs': [{'db': d['db'], 'user': d['db'], 'name': d['name'], 'bytes': sizes.get(d['db'], 0)} for d in a['dbs']]}


def h_db_delete(b):
    u, n = v_user(b.get('username')), v_dbname(b.get('name'))
    with LOCK:
        a = acct(u)
        db = f'{u}_{n}'
        if not any(d['db'] == db for d in a['dbs']):
            raise Err('Database not found', 404)
        drop_db(db)
        a['dbs'] = [d for d in a['dbs'] if d['db'] != db]
        save_state()
    return {'ok': True}


def h_db_password(b):
    u, n = v_user(b.get('username')), v_dbname(b.get('name'))
    with LOCK:
        a = acct(u)
        db = f'{u}_{n}'
        if not any(d['db'] == db for d in a['dbs']):
            raise Err('Database not found', 404)
        pw = new_password()
        mysql(f"ALTER USER '{db}'@'localhost' IDENTIFIED BY '{pw}'")
        for d in a['dbs']:
            if d['db'] == db:
                d['pw'] = pw
        save_state()
    return {'ok': True, 'db': db, 'user': db, 'password': pw, 'host': 'localhost'}


def fm_handler(op, fields):
    def h(b):
        u = v_user(b.get('username'))
        kw = {k: b.get(k) for k in fields if k in b}
        return fm(u, op, **kw)
    return h


ROUTES = {
    '/account/create': h_account_create, '/account/ensure': h_account_ensure, '/account/limits': h_account_limits,
    '/account/suspend': h_account_suspend, '/account/delete': h_account_delete, '/account/usage': h_account_usage,
    '/site/create': h_site_create, '/site/delete': h_site_delete, '/site/available': h_site_available,
    '/db/create': h_db_create, '/db/list': h_db_list, '/db/delete': h_db_delete, '/db/password': h_db_password,
    '/fm/list': fm_handler('list', ['path']), '/fm/read': fm_handler('read', ['path']),
    '/fm/write': fm_handler('write', ['path', 'content']), '/fm/mkdir': fm_handler('mkdir', ['path']),
    '/fm/delete': fm_handler('delete', ['path']), '/fm/rename': fm_handler('rename', ['path', 'new_name']),
    '/fm/upload': fm_handler('upload', ['path', 'name', 'b64']), '/fm/chunk': fm_handler('chunk', ['path', 'name', 'b64', 'uid', 'index', 'offset', 'last']), '/fm/download': fm_handler('download', ['path']),
    '/fm/unzip': fm_handler('unzip', ['path']), '/fm/logs': fm_handler('logs', []), '/fm/backup': fm_handler('backup', []),
}


cpapi.setup(sys.modules[__name__])


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('content-type', 'application/json')
        self.send_header('content-length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path in ('/', '/health'):
            return self.reply(200, {'ok': True, 'service': 'fgtm-hosting-agent'})
        self.reply(404, {'error': 'not found'})

    def do_POST(self):
        path = self.path.split('?')[0]
        if path.startswith('/cp/'):
            return cpapi.http_post(self, path)
        fn = ROUTES.get(path)
        if not fn:
            return self.reply(404, {'error': 'not found'})
        if not KEY or not hmac.compare_digest(self.headers.get('x-host-key', ''), KEY):
            return self.reply(403, {'error': 'forbidden'})
        try:
            n = int(self.headers.get('content-length', '0'))
            if n < 0 or n > 16 * 1024 * 1024:
                return self.reply(413, {'error': 'too large'})
            body = json.loads(self.rfile.read(n) or b'{}')
            if not isinstance(body, dict):
                raise ValueError
        except Exception:
            return self.reply(400, {'error': 'bad request'})
        try:
            self.reply(200, fn(body))
        except Err as e:
            self.reply(e.code, {'ok': False, 'error': e.msg})
        except Exception as e:
            print('agent error', path, repr(e), flush=True)
            self.reply(500, {'ok': False, 'error': 'Server error'})


def main():
    os.makedirs(ROOT, exist_ok=True)
    os.chmod(ROOT, 0o711)
    for d in (NGX_PATHS, NGX_HOSTS, FPM_SOCK_DIR):
        os.makedirs(d, exist_ok=True)
    try:
        os.chown(FPM_SOCK_DIR, pwd.getpwnam('www-data').pw_uid, WWW_GID)
    except Exception:
        pass
    load_state()
    with LOCK:
        for u in list(STATE['accounts']):
            try:
                apply_account(u)
            except Exception as e:
                print('reconcile failed for', u, repr(e), flush=True)
    threading.Thread(target=reload_worker, daemon=True).start()
    threading.Thread(target=cpapi.monitor_loop, daemon=True).start()
    if not KEY:
        print('WARNING: HOST_KEY is not set. All requests are refused.', flush=True)
    print('agent ready on', PORT, 'root', ROOT, flush=True)
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()


if __name__ == '__main__':
    main()
