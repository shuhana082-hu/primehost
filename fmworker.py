"""File operations for one hosting account. Always runs as that account's own unprivileged user
(started by agent.py), so it can never touch another account's files."""
import base64, io, json, os, re, shutil, subprocess, sys, urllib.request, zipfile

HIDDEN = {'.tmp', '.sessions', '.logs'}
MAX_READ = 1024 * 1024
MAX_UP = 8 * 1024 * 1024
MAX_BIG = 400 * 1024 * 1024


def fail(msg):
    print(json.dumps({'ok': False, 'error': msg}))
    sys.exit(0)


def used_bytes(root):
    total = 0
    for dp, dn, fn in os.walk(root):
        for f in fn:
            try:
                total += os.lstat(os.path.join(dp, f)).st_size
            except OSError:
                pass
    return total


def resolve(root, rel, allow_root=True):
    rel = (rel or '').replace('\\', '/').strip('/')
    parts = [p for p in rel.split('/') if p not in ('', '.')]
    if any(p == '..' for p in parts) or any('\0' in p for p in parts):
        fail('Invalid path')
    if parts and parts[0] in HIDDEN:
        fail('This folder is protected')
    full = os.path.join(root, *parts)
    # follow nothing outside the account
    real = os.path.realpath(full)
    rroot = os.path.realpath(root)
    if real != rroot and not real.startswith(rroot + os.sep):
        fail('Invalid path')
    if not parts and not allow_root:
        fail('Not allowed on the top folder')
    return full, '/'.join(parts)


def valid_name(n):
    return bool(n) and len(n) <= 120 and '/' not in n and '\\' not in n and n not in ('.', '..') and '\0' not in n


def extract_zip(z, dest_dir, root, quota, strip=0):
    infos = z.infolist()
    if len(infos) > 30000:
        fail('Too many files in the zip (limit 30000)')
    total = sum(i.file_size for i in infos)
    if quota and used_bytes(root) + total > quota:
        fail('Disk quota exceeded')
    if total > 2 * 1024 * 1024 * 1024:
        fail('Zip content is too large')
    rroot = os.path.realpath(root)
    count = 0
    for i in infos:
        name = i.filename.replace('\\', '/')
        if strip:
            name = '/'.join(name.split('/')[strip:])
        if not name or name.startswith('/') or '..' in name.split('/') or '\0' in name:
            continue
        if (i.external_attr >> 16) & 0o170000 == 0o120000:
            continue
        target = os.path.realpath(os.path.join(dest_dir, name))
        rel = target[len(rroot):].lstrip(os.sep).split(os.sep)
        if not target.startswith(rroot + os.sep) or rel[0] in HIDDEN:
            continue
        if i.is_dir() or name.endswith('/'):
            os.makedirs(target, exist_ok=True)
            continue
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with z.open(i) as src, open(target, 'wb') as out:
            shutil.copyfileobj(src, out, 1024 * 256)
        count += 1
    return count


def main():
    req = json.loads(sys.stdin.read())
    op, root, quota = req['op'], req['root'], int(req.get('quota', 0))
    path = req.get('path', '')

    if op == 'list':
        full, rel = resolve(root, path)
        if not os.path.isdir(full):
            fail('Folder not found')
        items = []
        for n in sorted(os.listdir(full), key=lambda s: s.lower()):
            if not rel and n in HIDDEN:
                continue
            p = os.path.join(full, n)
            try:
                st = os.lstat(p)
            except OSError:
                continue
            isdir = os.path.isdir(p) and not os.path.islink(p)
            items.append({'name': n, 'dir': isdir, 'size': 0 if isdir else st.st_size, 'mtime': int(st.st_mtime)})
        items.sort(key=lambda i: (not i['dir'], i['name'].lower()))
        print(json.dumps({'ok': True, 'path': rel, 'items': items[:2000]}))

    elif op == 'read':
        full, rel = resolve(root, path, False)
        if not os.path.isfile(full) or os.path.islink(full):
            fail('File not found')
        if os.path.getsize(full) > MAX_READ:
            fail('File is too large to edit here (limit 1 MB)')
        with open(full, 'rb') as f:
            data = f.read()
        try:
            text = data.decode('utf-8')
        except UnicodeDecodeError:
            fail('This file is not a text file')
        print(json.dumps({'ok': True, 'path': rel, 'content': text}))

    elif op == 'write':
        full, rel = resolve(root, path, False)
        data = req.get('content', '').encode('utf-8')
        if len(data) > MAX_READ:
            fail('Content is too large (limit 1 MB)')
        old = os.path.getsize(full) if os.path.isfile(full) else 0
        if quota and used_bytes(root) - old + len(data) > quota:
            fail('Disk quota exceeded')
        os.makedirs(os.path.dirname(full), exist_ok=True)
        if os.path.islink(full) or os.path.isdir(full):
            fail('Cannot write here')
        with open(full, 'wb') as f:
            f.write(data)
        print(json.dumps({'ok': True}))

    elif op == 'mkdir':
        full, rel = resolve(root, path, False)
        if os.path.exists(full):
            fail('Already exists')
        os.makedirs(full)
        print(json.dumps({'ok': True}))

    elif op == 'delete':
        full, rel = resolve(root, path, False)
        if '/' not in rel and os.path.isdir(full) and req.get('protect_sites') and rel in req['protect_sites']:
            fail('This is a site folder. Delete the site from the Sites page.')
        if os.path.islink(full) or os.path.isfile(full):
            os.remove(full)
        elif os.path.isdir(full):
            shutil.rmtree(full)
        else:
            fail('Not found')
        print(json.dumps({'ok': True}))

    elif op == 'rename':
        full, rel = resolve(root, path, False)
        new = req.get('new_name', '')
        if not valid_name(new):
            fail('Invalid new name')
        if '/' not in rel and req.get('protect_sites') and rel in req['protect_sites']:
            fail('Site folders cannot be renamed')
        dest = os.path.join(os.path.dirname(full), new)
        if os.path.exists(dest):
            fail('A file with that name already exists')
        os.rename(full, dest)
        print(json.dumps({'ok': True}))

    elif op == 'upload':
        name = req.get('name', '')
        if not valid_name(name):
            fail('Invalid file name')
        dfull, rel = resolve(root, path)
        if not os.path.isdir(dfull):
            fail('Folder not found')
        data = base64.b64decode(req.get('b64', ''), validate=False)
        if len(data) > MAX_UP:
            fail('File is too large (limit 6 MB per upload)')
        dest = os.path.join(dfull, name)
        old = os.path.getsize(dest) if os.path.isfile(dest) else 0
        if quota and used_bytes(root) - old + len(data) > quota:
            fail('Disk quota exceeded')
        if os.path.islink(dest) or os.path.isdir(dest):
            fail('Cannot overwrite this item')
        with open(dest, 'wb') as f:
            f.write(data)
        print(json.dumps({'ok': True}))

    elif op == 'chunk':
        name = req.get('name', '')
        if not valid_name(name):
            fail('Invalid file name')
        dfull, rel = resolve(root, path)
        if not os.path.isdir(dfull):
            fail('Folder not found')
        uid_ = str(req.get('uid', ''))
        if not re.fullmatch(r'[a-f0-9]{8,32}', uid_):
            fail('Bad upload id')
        idx = int(req.get('index', 0))
        offset = int(req.get('offset', 0))
        data = base64.b64decode(req.get('b64', ''), validate=False)
        if len(data) > MAX_UP:
            fail('Chunk is too large')
        tmpd = os.path.join(root, '.tmp')
        os.makedirs(tmpd, exist_ok=True)
        part = os.path.join(tmpd, 'up-' + uid_ + '.part')
        if idx == 0:
            open(part, 'wb').close()
        elif not os.path.isfile(part):
            fail('Upload was interrupted. Please upload again.')
        cur = os.path.getsize(part)
        if cur > offset:
            os.truncate(part, offset)
            cur = offset
        if cur != offset:
            fail('Upload was interrupted. Please upload again.')
        if cur + len(data) > MAX_BIG:
            os.remove(part)
            fail('File is too large (limit 400 MB)')
        if quota and used_bytes(root) + len(data) > quota:
            os.remove(part)
            fail('Disk quota exceeded')
        with open(part, 'ab') as f:
            f.write(data)
        if req.get('last'):
            dest = os.path.join(dfull, name)
            if os.path.islink(dest) or os.path.isdir(dest):
                os.remove(part)
                fail('Cannot overwrite this item')
            os.replace(part, dest)
        print(json.dumps({'ok': True}))

    elif op == 'download':
        full, rel = resolve(root, path, False)
        if not os.path.isfile(full) or os.path.islink(full):
            fail('File not found')
        if os.path.getsize(full) > MAX_UP:
            fail('File is too large to download here (limit 6 MB)')
        with open(full, 'rb') as f:
            print(json.dumps({'ok': True, 'name': os.path.basename(full), 'b64': base64.b64encode(f.read()).decode()}))

    elif op == 'unzip':
        full, rel = resolve(root, path, False)
        if not os.path.isfile(full) or not full.lower().endswith('.zip'):
            fail('Choose a .zip file')
        dest_dir = os.path.dirname(full)
        base_used = used_bytes(root)
        total = 0
        try:
            z = zipfile.ZipFile(full)
        except Exception:
            fail('This zip file is damaged')
        infos = z.infolist()
        if len(infos) > 30000:
            fail('Too many files in the zip (limit 30000)')
        for i in infos:
            total += i.file_size
        if quota and base_used + total > quota:
            fail('Disk quota exceeded')
        if total > 2 * 1024 * 1024 * 1024:
            fail('Zip content is too large')
        rroot = os.path.realpath(root)
        count = 0
        for i in infos:
            name = i.filename.replace('\\', '/')
            if name.startswith('/') or '..' in name.split('/') or '\0' in name:
                continue
            if (i.external_attr >> 16) & 0o170000 == 0o120000:   # symlink entry
                continue
            target = os.path.realpath(os.path.join(dest_dir, name))
            if not target.startswith(rroot + os.sep) or target.split(os.sep)[len(rroot.split(os.sep))] in HIDDEN:
                continue
            if i.is_dir():
                os.makedirs(target, exist_ok=True)
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with z.open(i) as src, open(target, 'wb') as out:
                shutil.copyfileobj(src, out, 1024 * 256)
            count += 1
        print(json.dumps({'ok': True, 'files': count}))

    elif op == 'fetchzip':
        url = str(req.get('url', ''))
        if not re.fullmatch(r'https://[A-Za-z0-9.\-]+/[A-Za-z0-9._/\-]{1,100}', url) and not (os.environ.get('FM_ALLOW_HTTP') and url.startswith('http://127.0.0.1')):
            fail('Download address is not allowed')
        dest, _ = resolve(root, path, True)
        os.makedirs(dest, exist_ok=True)
        tmp = os.path.join(root, '.tmp', 'dl.zip')
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'prime-host'}), timeout=60) as r, open(tmp, 'wb') as out:
                size = 0
                while True:
                    chunk = r.read(262144)
                    if not chunk:
                        break
                    size += len(chunk)
                    if size > 60 * 1024 * 1024:
                        fail('Download is too large')
                    out.write(chunk)
            try:
                z = zipfile.ZipFile(tmp)
            except Exception:
                fail('Downloaded file is not a valid zip')
            count = extract_zip(z, dest, root, quota, int(req.get('strip', 0)))
        except urllib.error.URLError:
            fail('Could not download. The server cannot reach that address.')
        finally:
            try:
                os.remove(tmp)
            except OSError:
                pass
        print(json.dumps({'ok': True, 'files': count}))

    elif op == 'git':
        action, url = req.get('action'), str(req.get('url', ''))
        full, rel = resolve(root, path, False)
        env = {'PATH': '/usr/bin:/bin', 'HOME': os.path.join(root, '.tmp'), 'GIT_TERMINAL_PROMPT': '0', 'GIT_CONFIG_NOSYSTEM': '1'}
        saved = None
        if action == 'clone':
            ok_url = re.fullmatch(r'https://(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)/[A-Za-z0-9._\-]+/[A-Za-z0-9._\-]+(\.git)?/?', url) or (os.environ.get('FM_ALLOW_GITFILE') and url.startswith('file:///'))
            if not ok_url:
                fail('Use an https link from GitHub, GitLab, Bitbucket or Codeberg')
            if os.path.isdir(full):
                ent = os.listdir(full)
                if ent == ['index.html']:
                    try:
                        txt = open(os.path.join(full, 'index.html'), encoding='utf-8', errors='ignore').read(4000)
                        if 'This site is live' in txt:
                            saved = txt
                            os.remove(os.path.join(full, 'index.html'))
                    except OSError:
                        pass
                if os.listdir(full):
                    fail('Choose a folder that does not exist or is empty')
                os.rmdir(full)
            cmd = ['git', 'clone', '--depth', '1', '--no-tags', '--', url, full]
        elif action == 'pull':
            if not os.path.isdir(os.path.join(full, '.git')):
                fail('This folder is not a git repository')
            cmd = ['git', '-C', full, 'pull', '--ff-only']
        else:
            fail('Unknown git action')
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=100, env=env, cwd=root)
        except subprocess.TimeoutExpired:
            shutil.rmtree(full, ignore_errors=True) if action == 'clone' else None
            fail('Git took too long')
        out = (r.stdout + r.stderr)[-1500:]
        if r.returncode != 0:
            if saved is not None:
                try:
                    os.makedirs(full, exist_ok=True)
                    with open(os.path.join(full, 'index.html'), 'w', encoding='utf-8') as f:
                        f.write(saved)
                except OSError:
                    pass
            fail('Git failed: ' + out.strip().split('\n')[-1][:200])
        if quota and used_bytes(root) > quota:
            if action == 'clone':
                shutil.rmtree(full, ignore_errors=True)
            fail('Disk quota exceeded')
        print(json.dumps({'ok': True, 'output': out}))

    elif op == 'du':
        full, rel = resolve(root, path)
        if not os.path.isdir(full):
            fail('Folder not found')
        rows = []
        for n in sorted(os.listdir(full)):
            if not rel and n in HIDDEN:
                continue
            p = os.path.join(full, n)
            if os.path.islink(p):
                continue
            if os.path.isdir(p):
                rows.append({'name': n, 'dir': True, 'bytes': used_bytes(p)})
            else:
                try:
                    rows.append({'name': n, 'dir': False, 'bytes': os.lstat(p).st_size})
                except OSError:
                    pass
        rows.sort(key=lambda r: -r['bytes'])
        print(json.dumps({'ok': True, 'items': rows[:200], 'total': sum(r['bytes'] for r in rows)}))

    elif op == 'usage':
        print(json.dumps({'ok': True, 'bytes': used_bytes(root)}))

    elif op == 'logs':
        p = os.path.join(root, '.logs', 'php_error.log')
        text = ''
        if os.path.isfile(p):
            with open(p, 'rb') as f:
                f.seek(0, 2)
                size = f.tell()
                f.seek(max(0, size - 20000))
                text = f.read().decode('utf-8', 'replace')
        print(json.dumps({'ok': True, 'log': text}))

    elif op == 'backup':
        buf = io.BytesIO()
        total = 0
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
            for dp, dn, fn in os.walk(root):
                dn[:] = [d for d in dn if not (dp == root and d in HIDDEN)]
                for f in fn:
                    p = os.path.join(dp, f)
                    if os.path.islink(p):
                        continue
                    total += os.path.getsize(p)
                    if total > 40 * 1024 * 1024:
                        fail('Account is too large for a one-click backup (limit 40 MB of files)')
                    z.write(p, os.path.relpath(p, root))
        data = buf.getvalue()
        if len(data) > 12 * 1024 * 1024:
            fail('Backup is too large to download here (limit 12 MB zipped)')
        print(json.dumps({'ok': True, 'name': 'backup.zip', 'b64': base64.b64encode(data).decode()}))

    else:
        fail('Unknown operation')


try:
    main()
except SystemExit:
    raise
except Exception as e:
    print(json.dumps({'ok': False, 'error': 'File operation failed: ' + type(e).__name__}))
