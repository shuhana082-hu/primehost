(function () {
'use strict';
var TK = 'ph_cp_token';
var ME = null, ROUTE = '', FM = { path: '' };

/* ---------- icons (SVG only) ---------- */
var IC = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  fwd: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  route: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="18" r="2"/><path d="M6 8v3a4 4 0 0 0 4 4h6"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  track: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  import: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-3 3 3 3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  pie: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/>',
  git: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 8v8M18 11c0 4-6 3-12 5"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  wand: '<path d="m4 20 11-11M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 12l.7 1.3L21 14l-1.3.7L19 16l-.7-1.3L17 14l1.3-.7z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  wp: '<circle cx="12" cy="12" r="9"/><path d="M6.5 8.5l3 8 2.5-6 2.5 6 3-8"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  pulse: '<path d="M3 12h4l2-6 4 12 2-6h6"/>',
  redirect: '<path d="M4 7h10a4 4 0 0 1 0 8H8m0 0 3-3m-3 3 3 3"/>',
  dns: '<rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  backup: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>',
  restore: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>',
  brush: '<path d="M4 20c4 0 5-2 5-4M9 16 19 6a2 2 0 0 0-3-3L6 13z"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 11 7.6-4M8.2 13l7.6 4"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  out: '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  home: '<path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  dl: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M4 20h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  zip: '<path d="M6 3h8l5 5v13H6z"/><path d="M11 6h2M11 9h2M11 12h2"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  up: '<path d="M12 19V5m0 0-5 5m5-5 5 5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4M4 20h16"/>'
};
function ic(n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || IC.file) + '</svg>'; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function bytes(n) { n = Number(n) || 0; if (n < 1024) return n + ' B'; var u = ['KB', 'MB', 'GB', 'TB'], i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < 3); return n.toFixed(n < 10 ? 2 : 1) + ' ' + u[i]; }
function dt(t) { return t ? new Date(t * 1000).toLocaleString() : '-'; }

/* ---------- tool catalogue ---------- */
var LOCK = {
  email: ['Email is not available on this server', 'Your hosting runs on a web platform that only accepts web (HTTP/HTTPS) traffic. Mail servers need the mail ports (25, 465, 587, 993) and a domain with MX records, and these are blocked here, so mailboxes cannot be created honestly. Use a free mail host such as Zoho Mail or your domain registrar, and keep this panel for your website.'],
  dns: ['DNS tools are not available', 'DNS records live at your domain registrar or at the DNS provider (for example Cloudflare), not on a web server. Edit your records there and point them to this hosting.'],
  ftp: ['Web Disk (WebDAV/FTP) is not available', 'Web Disk and FTP need extra network ports that this hosting platform does not open. Use File Manager, Git or the zip upload instead.'],
  rdb: ['Remote database access is not available', 'MySQL port 3306 cannot be opened to the internet on this platform. Use Manage My Databases and the built-in database manager, or connect from your site code (host: localhost).'],
  enc: ['Mail encryption is not available', 'It belongs to the mail system, which is not available on this server.'],
  builder: ['This builder is not included', 'This tool is a paid third party service and is not part of this hosting. Use WordPress Management for a visual website builder.'],
  social: ['Social media tools are not included', 'This tool needs an external social platform integration which is not part of this hosting.']
};
var TOOLS = [
  ['Email', 'c-mail', 'mail', [
    ['Email Accounts', 'mail', 'email'], ['Forwarders', 'fwd', 'email'], ['Email Routing', 'route', 'email'], ['Autoresponders', 'bot', 'email'],
    ['Default Address', 'inbox', 'email'], ['Mailing Lists', 'list', 'email'], ['Track Delivery', 'track', 'email'], ['Global Email Filters', 'filter', 'email'],
    ['Email Filters', 'filter', 'email'], ['Email Deliverability', 'shield', 'email'], ['Address Importer', 'import', 'email'], ['Spam Filters', 'shield', 'email'],
    ['Encryption', 'lock', 'enc'], ['BoxTrapper', 'inbox', 'enc'], ['Calendars and Contacts', 'cal', 'email'], ['Calendars and Contacts Sharing', 'cal', 'email'],
    ['Calendars and Contacts Management', 'user', 'email'], ['Email Disk Usage', 'pie', 'email']]],
  ['Files', 'c-files', 'folder', [
    ['File Manager', 'folder', '#/files'], ['Images', 'image', '#/images'], ['Directory Privacy', 'lock', '#/dirpriv'], ['Disk Usage', 'pie', '#/disk'],
    ['Web Disk', 'dl', 'ftp'], ['Backup', 'backup', '#/backup'], ['Backup Wizard', 'wand', '#/wizard'], ['Git Version Control', 'git', '#/git'],
    ['File and Directory Restoration', 'restore', '#/restore'], ['Error Log', 'list', '#/errors']]],
  ['Databases', 'c-db', 'db', [
    ['phpMyAdmin', 'db', '#/dbtool'], ['Manage My Databases', 'db', '#/dbs'], ['Database Wizard', 'wand', '#/dbwizard'], ['Remote Database Access', 'dns', 'rdb']]],
  ['Domains', 'c-dom', 'globe', [
    ['WordPress Management', 'wp', '#/wp'], ['Sitejet Builder', 'brush', 'builder'], ['Social Media Management', 'share', 'social'], ['Domains', 'globe', '#/domains'],
    ['Redirects', 'redirect', '#/redirects'], ['Zone Editor', 'dns', 'dns'], ['Dynamic DNS', 'refresh', 'dns'], ['Search Engine Optimization', 'chart', '#/seo'],
    ['Site Quality Monitoring', 'pulse', '#/monitor']]],
  ['Preferences', 'c-set', 'gear', [['Password and Security', 'key', '#/password']]]
];
var PAGES = {};
TOOLS.forEach(function (s) { s[3].forEach(function (t) { if (t[2][0] === '#') PAGES[t[2].slice(1)] = { title: t[0], icon: t[1], cls: s[1] }; }); });
PAGES['/dbtool'].desc = 'Open the database manager for any of your databases.';

/* ---------- api ---------- */
function api(name, body) {
  var tok = sessionStorage.getItem(TK) || '';
  return fetch('/cp/api/' + name, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify(body || {}) })
    .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Server error' }; }).then(function (j) { j.__s = r.status; return j; }); })
    .then(function (j) { if (j.__s === 401 && j.auth === false) { logout(true); throw new Error('auth'); } if (!j.ok) throw new Error(j.error || 'Failed'); return j; });
}
function pub(path, body) {
  return fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
}
function toast(msg, kind) {
  var t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, 3800);
}
function fail(e) { if (e && e.message !== 'auth') toast(e.message || 'Failed', 'bad'); }
function modal(html, wide) {
  var m = document.createElement('div'); m.className = 'mo';
  m.innerHTML = '<div class="md' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
  m.addEventListener('mousedown', function (e) { if (e.target === m) m.remove(); });
  document.body.appendChild(m);
  var f = $('input,textarea,select', m); if (f) f.focus();
  return m;
}
function ask(title, fields, okLabel) {
  return new Promise(function (res) {
    var h = '<h3>' + esc(title) + '</h3><form class="fg">' + fields.map(function (f) {
      return '<div><label class="fl">' + esc(f.label) + '</label><input class="f" name="' + f.name + '" type="' + (f.type || 'text') + '" value="' + esc(f.value || '') + '" ' + (f.ph ? 'placeholder="' + esc(f.ph) + '"' : '') + ' autocomplete="off"></div>';
    }).join('') + '<div class="ma"><button type="button" class="btn" data-x>Cancel</button><button class="btn pri">' + esc(okLabel || 'OK') + '</button></div></form>';
    var m = modal(h);
    $('[data-x]', m).onclick = function () { m.remove(); res(null); };
    $('form', m).onsubmit = function (e) { e.preventDefault(); var o = {}; fields.forEach(function (f) { o[f.name] = $('[name=' + f.name + ']', m).value; }); m.remove(); res(o); };
  });
}
function confirmBox(msg, label) {
  return new Promise(function (res) {
    var m = modal('<h3>Please confirm</h3><p>' + esc(msg) + '</p><div class="ma"><button class="btn" data-n>Cancel</button><button class="btn pri" data-y>' + esc(label || 'Yes, continue') + '</button></div>');
    $('[data-n]', m).onclick = function () { m.remove(); res(false); };
    $('[data-y]', m).onclick = function () { m.remove(); res(true); };
  });
}
function busy(btn, p) {
  if (btn) btn.disabled = true;
  return p.then(function (v) { if (btn) btn.disabled = false; return v; }, function (e) { if (btn) btn.disabled = false; throw e; });
}
function saveBlob(name, b64) {
  var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u])); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function readB64(file) {
  return new Promise(function (res, rej) {
    var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = function () { rej(new Error('Could not read the file')); }; r.readAsDataURL(file);
  });
}
function pickFiles(accept, multiple) {
  return new Promise(function (res) {
    var i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multiple;
    i.onchange = function () { res(Array.prototype.slice.call(i.files)); }; i.click();
  });
}

/* ---------- auth ---------- */
function logout(expired) {
  sessionStorage.removeItem(TK); ME = null; loginView(expired ? 'Your session ended. Please sign in again.' : '');
}
function brandMark() { return '<div class="mk"><svg class="i" viewBox="0 0 24 24" style="color:#fff"><path d="M8 20V5h6a4.5 4.5 0 0 1 0 9H8"/></svg></div>'; }
function loginView(msg) {
  document.title = 'Sign in | Control Panel';
  $('#root').innerHTML = '<div class="lg"><form class="card lc" id="lf"><div class="brand" style="color:var(--tx);padding:0">' + brandMark() + '<div>PRIME HOST<small style="color:var(--mut)">Control Panel</small></div></div>' +
    '<h2>Sign in</h2><p class="mut sm" style="margin:0 0 16px">Use the username and password of your hosting service.</p>' +
    (msg ? '<div class="note warn">' + esc(msg) + '</div>' : '') +
    '<div class="fg"><div><label class="fl">Username</label><input class="f" name="u" autocomplete="username" autocapitalize="none" required></div>' +
    '<div><label class="fl">Password</label><input class="f" name="p" type="password" autocomplete="current-password" required></div></div>' +
    '<button class="btn pri" style="width:100%">Sign in</button><p class="mut sm" style="margin:14px 0 0">Tip: open this panel from your dashboard to sign in automatically.</p></form></div>';
  $('#lf').onsubmit = function (e) {
    e.preventDefault(); var b = $('button', e.target);
    busy(b, pub('/cp/login', { username: e.target.u.value, password: e.target.p.value })).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'Sign in failed'); sessionStorage.setItem(TK, j.token); start();
    }).catch(fail);
  };
}

/* ---------- shell ---------- */
function shell() {
  var nav = '<div class="nav"><a href="#/" data-r="/">' + ic('grid') + 'Tools</a>';
  TOOLS.slice(0, 4).forEach(function (s) {
    var ls = s[3].filter(function (t) { return t[2][0] === '#'; });
    if (!ls.length) return;
    nav += '<h4>' + s[0] + '</h4>';
    ls.forEach(function (t) { nav += '<a href="' + t[2] + '" data-r="' + t[2].slice(1) + '">' + ic(t[1]) + esc(t[0]) + '</a>'; });
  });
  nav += '<h4>Account</h4><a href="#/password" data-r="/password">' + ic('key') + 'Password and Security</a></div>';
  $('#root').innerHTML = '<div class="app"><aside class="side" id="side"><div class="brand">' + brandMark() + '<div>PRIME HOST<small>Control Panel</small></div></div>' + nav + '</aside>' +
    '<div class="main"><header class="top"><button class="burger" id="bg" aria-label="Menu">' + ic('menu') + '</button>' +
    '<div class="srch">' + ic('track') + '<input id="q" placeholder="Search tools (press /)" autocomplete="off"></div><div class="sp"></div>' +
    '<button class="ib" id="th" title="Dark mode">' + ic('moon') + '</button>' +
    '<div class="chip"><span class="av">' + esc(ME.username[0]) + '</span><span class="nm">' + esc(ME.username) + '</span></div>' +
    '<button class="ib" id="lo" title="Sign out">' + ic('out') + '</button></header><main class="page" id="pg"></main></div></div>';
  $('#bg').onclick = function () { $('#side').classList.toggle('open'); };
  $('#lo').onclick = function () { logout(); };
  $('#th').onclick = function () {
    var d = document.documentElement; var dark = d.getAttribute('data-theme') === 'dark';
    if (dark) d.removeAttribute('data-theme'); else d.setAttribute('data-theme', 'dark');
    try { localStorage.setItem('ph_cp_theme', dark ? 'light' : 'dark'); } catch (e) { /* ignore */ }
  };
  $('#side').addEventListener('click', function (e) { if (e.target.closest('a')) $('#side').classList.remove('open'); });
  $('#q').oninput = function (e) { filterTools(e.target.value); };
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); if (location.hash !== '#/' && location.hash !== '') location.hash = '#/'; $('#q').focus(); }
  });
}
function setPage(html) { var pg = $('#pg'); pg.innerHTML = '<div class="view">' + html + '</div>'; return pg; }
function head(title, desc, icon, cls) {
  return '<div class="bc"><a href="#/">Home</a> / <span>' + esc(title) + '</span></div><div class="pt"><div class="ico ' + (cls || 'c-files') + '">' + ic(icon || 'file') + '</div><div><h1 style="font-size:22px">' + esc(title) + '</h1>' + (desc ? '<p>' + esc(desc) + '</p>' : '') + '</div></div>';
}
function loading() { return '<div class="load"><span class="spin"></span></div>'; }

/* ---------- home ---------- */
function tileHtml(t, cls) {
  var lock = t[2][0] !== '#';
  return '<' + (lock ? 'button' : 'a') + ' class="tile' + (lock ? ' lock' : '') + '" ' + (lock ? 'data-lock="' + t[2] + '" data-tn="' + esc(t[0]) + '"' : 'href="' + t[2] + '"') + ' data-name="' + esc(t[0].toLowerCase()) + '">' +
    '<span class="ti ' + cls + '">' + ic(t[1]) + '</span><span>' + esc(t[0]) + '</span></' + (lock ? 'button' : 'a') + '>';
}
function filterTools(q) {
  q = q.trim().toLowerCase();
  if (location.hash !== '#/' && location.hash !== '' && q) { location.hash = '#/'; setTimeout(function () { filterTools(q); }, 120); return; }
  $$('.tile').forEach(function (t) { t.style.display = !q || t.getAttribute('data-name').indexOf(q) >= 0 ? '' : 'none'; });
  $$('.sect').forEach(function (s) { s.style.display = $$('.tile', s).some(function (t) { return t.style.display !== 'none'; }) ? '' : 'none'; });
}
function statRow(label, val, pct, hot) {
  return '<div class="stat"><div class="l"><span>' + esc(label) + '</span><b>' + val + '</b></div>' + (pct != null ? '<div class="meter' + (hot ? ' hot' : '') + '"><i style="width:' + Math.min(100, pct) + '%"></i></div>' : '') + '</div>';
}
function home() {
  var m = ME, quota = m.quota_mb * 1048576, dp = quota ? 100 * m.disk_bytes / quota : 0;
  var left = TOOLS.map(function (s) {
    return '<section class="card sect"><h3>' + ic(s[2]) + esc(s[0]) + '</h3><div class="tiles stag">' + s[3].map(function (t) { return tileHtml(t, s[1]); }).join('') + '</div></section>';
  }).join('');
  var ssl = m.ssl ? '<span class="badge ok">Active</span>' : '<span class="badge warn">Not active</span>';
  var right = '<section class="card info" style="margin-bottom:18px"><h3 class="pad" style="padding-bottom:6px;font-size:15px">General Information</h3><dl>' +
    '<div class="row"><dt>Current User</dt><dd>' + esc(m.username) + '</dd></div>' +
    '<div class="row"><dt>Plan</dt><dd>' + esc(m.plan_name) + '</dd></div>' +
    '<div class="row"><dt>Primary Domain</dt><dd>' + esc(m.primary) + '</dd></div>' +
    '<div class="row"><dt>SSL Certificate</dt><dd>' + ssl + '</dd></div>' +
    '<div class="row"><dt>Shared IP Address</dt><dd>' + esc(m.shared_ip) + '</dd></div>' +
    '<div class="row"><dt>Home Directory</dt><dd class="mono">' + esc(m.home) + '</dd></div>' +
    '<div class="row"><dt>Last Login IP</dt><dd>' + esc(m.last_ip) + '</dd></div>' +
    '<div class="row"><dt>Theme</dt><dd>' + esc(m.theme) + '</dd></div>' +
    '<div class="row"><dt>Server Information</dt><dd><a href="#" data-srv>View</a></dd></div></dl></section>' +
    '<section class="card info"><h3 class="pad" style="padding-bottom:6px;font-size:15px">Statistics</h3>' +
    statRow('Mailing Lists', '<span class="mut">Not available</span>') + statRow('Email Accounts', '<span class="mut">Not available</span>') +
    statRow('Alias/Addon Domains', m.sites.length + ' / ' + m.max_sites, 100 * m.sites.length / Math.max(1, m.max_sites)) +
    statRow('Disk Usage', bytes(m.disk_bytes) + ' / ' + bytes(quota), dp, dp > 85) +
    statRow('Database Disk Usage', bytes(m.db_bytes)) +
    statRow('MySQL Databases', m.dbs + ' / ' + m.max_dbs, m.max_dbs ? 100 * m.dbs / m.max_dbs : 0) + '</section>';
  var warn = m.suspended ? '<div class="note bad"><b>This service is suspended.</b> Your sites are offline. Pay the pending invoice in your dashboard to resume.</div>' : '';
  var pg = setPage(warn + '<div class="home"><div>' + left + '</div><div>' + right + '</div></div>');
  var q = $('#q'); if (q && q.value) filterTools(q.value);
  $('[data-srv]', pg).onclick = function (e) {
    e.preventDefault(); var s = m.server;
    modal('<h3>Server Information</h3><div class="info"><dl><div class="row"><dt>Operating system</dt><dd>' + esc(s.os) + '</dd></div><div class="row"><dt>PHP version</dt><dd>' + esc(s.php) + '</dd></div><div class="row"><dt>MariaDB version</dt><dd>' + esc(s.db) + '</dd></div><div class="row"><dt>Web server</dt><dd>Nginx ' + esc(s.nginx) + '</dd></div><div class="row"><dt>Last login</dt><dd>' + esc(dt(m.last_t)) + '</dd></div></dl></div><div class="ma"><button class="btn pri" data-c>Close</button></div>');
    $('.mo [data-c]').onclick = function () { $('.mo').remove(); };
  };
  pg.addEventListener('click', function (e) {
    var t = e.target.closest('[data-lock]'); if (!t) return;
    var L = LOCK[t.getAttribute('data-lock')];
    var mm = modal('<h3>' + esc(t.getAttribute('data-tn')) + '</h3><div class="note warn"><b>' + esc(L[0]) + '</b></div><p>' + esc(L[1]) + '</p><div class="ma"><button class="btn pri" data-c>Understood</button></div>');
    $('[data-c]', mm).onclick = function () { mm.remove(); };
  });
}

/* ---------- files ---------- */
var IMG_RE = /\.(png|jpe?g|gif|webp|svg|ico|bmp)$/i, TXT_RE = /\.(txt|md|html?|css|js|json|php|xml|ini|htaccess|env|yml|yaml|sql|log|csv|conf|htm|svg)$/i;
function siteUrl(path) {
  var p = path.split('/'); if (!p[0] || ME.sites.indexOf(p[0]) < 0) return '';
  if (ME.has_base) return 'https://' + p[0] + '.' + ME.base + (p.length > 1 ? '/' + p.slice(1).map(encodeURIComponent).join('/') : '');
  return ME.origin + '/s/' + p.map(encodeURIComponent).join('/');
}
function crumbs(path) {
  var parts = path ? path.split('/') : [], acc = '', h = '<a href="#" data-go="">Home</a>';
  parts.forEach(function (p) { acc += (acc ? '/' : '') + p; h += ' / <a href="#" data-go="' + esc(acc) + '">' + esc(p) + '</a>'; });
  return h;
}
function files() {
  var pg = setPage(head('File Manager', 'Upload, edit and organise the files of your websites.', 'folder', 'c-files') + '<div id="fx">' + loading() + '</div>');
  function load(path) {
    FM.path = path;
    $('#fx').innerHTML = loading();
    api('fm/list', { path: path }).then(function (j) { draw(j.items); }).catch(function (e) { fail(e); $('#fx').innerHTML = '<div class="note bad">' + esc(e.message) + '</div>'; });
  }
  function draw(items) {
    var path = FM.path;
    var rows = items.map(function (i) {
      var full = (path ? path + '/' : '') + i.name, isz = !i.dir && /\.zip$/i.test(i.name), canEdit = !i.dir && i.size <= 1048576 && (TXT_RE.test(i.name) || i.name.indexOf('.') < 0);
      return '<tr><td><span class="ent ' + (i.dir ? '' : 'f') + '" ' + (i.dir ? 'data-go="' + esc(full) + '"' : '') + '>' + ic(i.dir ? 'folder' : 'file') + '<span>' + esc(i.name) + '</span></span></td><td>' + (i.dir ? '-' : bytes(i.size)) + '</td><td class="mut">' + esc(dt(i.mtime)) + '</td><td class="act">' +
        (canEdit ? '<button class="btn sm" data-ed="' + esc(full) + '">' + ic('edit') + 'Edit</button> ' : '') +
        (isz ? '<button class="btn sm" data-uz="' + esc(full) + '">' + ic('zip') + 'Extract</button> ' : '') +
        (!i.dir ? '<button class="btn sm" data-dl="' + esc(full) + '">' + ic('dl') + '</button> ' : '') +
        '<button class="btn sm" data-rn="' + esc(full) + '" data-n="' + esc(i.name) + '">' + ic('edit') + 'Rename</button> <button class="btn sm danger" data-del="' + esc(full) + '">' + ic('trash') + '</button></td></tr>';
    }).join('');
    var su = siteUrl(path);
    $('#fx').innerHTML = '<div class="tb"><button class="btn" data-up ' + (path ? '' : 'disabled') + '>' + ic('up') + 'Up</button><button class="btn" data-nf>' + ic('file') + 'New File</button><button class="btn" data-nd>' + ic('folder') + 'New Folder</button>' +
      '<button class="btn pri" data-upl>' + ic('upload') + 'Upload</button><button class="btn" data-rf>' + ic('refresh') + '</button>' + (su ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc(su + '/') + '">' + ic('ext') + 'Open in browser</a>' : '') + '</div>' +
      '<div class="bc">' + crumbs(path) + '</div><div class="card tw"><table class="t"><thead><tr><th>Name</th><th>Size</th><th>Modified</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="4" class="empty">This folder is empty.</td></tr>') + '</tbody></table></div>' +
      '<p class="mut sm" style="margin-top:10px">Files up to 400 MB can be uploaded (large files are sent in parts). For a big site upload a .zip, then press Extract next to it. Git Version Control also works. Each website lives in its own folder.</p>';
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-go],[data-up],[data-nf],[data-nd],[data-upl],[data-rf],[data-ed],[data-uz],[data-dl],[data-rn],[data-del]'); if (!b) return;
    if (b.tagName === 'A') e.preventDefault();
    var path = FM.path;
    if (b.hasAttribute('data-go')) return load(b.getAttribute('data-go'));
    if (b.hasAttribute('data-up')) return load(path.split('/').slice(0, -1).join('/'));
    if (b.hasAttribute('data-rf')) return load(path);
    if (b.hasAttribute('data-nf')) return ask('New file', [{ name: 'n', label: 'File name', ph: 'index.html' }], 'Create').then(function (r) { if (r && r.n) api('fm/write', { path: (path ? path + '/' : '') + r.n, content: '' }).then(function () { load(path); }).catch(fail); });
    if (b.hasAttribute('data-nd')) return ask('New folder', [{ name: 'n', label: 'Folder name' }], 'Create').then(function (r) { if (r && r.n) api('fm/mkdir', { path: (path ? path + '/' : '') + r.n }).then(function () { load(path); }).catch(fail); });
    if (b.hasAttribute('data-upl')) return pickFiles('', true).then(function (fl) { uploadMany(fl, path, function () { load(path); }); });
    if (b.hasAttribute('data-ed')) return editFile(b.getAttribute('data-ed'));
    if (b.hasAttribute('data-uz')) return busy(b, api('fm/unzip', { path: b.getAttribute('data-uz') })).then(function (j) { toast('Extracted ' + j.files + ' files', 'ok'); load(path); }).catch(fail);
    if (b.hasAttribute('data-dl')) return busy(b, api('fm/download', { path: b.getAttribute('data-dl') })).then(function (j) { saveBlob(j.name, j.b64); }).catch(fail);
    if (b.hasAttribute('data-rn')) return ask('Rename', [{ name: 'n', label: 'New name', value: b.getAttribute('data-n') }], 'Rename').then(function (r) { if (r && r.n) api('fm/rename', { path: b.getAttribute('data-rn'), new_name: r.n }).then(function () { load(path); }).catch(fail); });
    if (b.hasAttribute('data-del')) return confirmBox('Delete "' + b.getAttribute('data-del').split('/').pop() + '"? This cannot be undone.', 'Delete').then(function (y) { if (y) api('fm/delete', { path: b.getAttribute('data-del') }).then(function () { load(path); }).catch(fail); });
  };
  load(FM.path);
}
var BIGMAX = 400 * 1048576, CHUNK = 3 * 1048576;
function uploadBig(f, path, name, prog) {
  var uid = ''; for (var k = 0; k < 16; k++) uid += Math.floor(Math.random() * 16).toString(16);
  var n = Math.max(1, Math.ceil(f.size / CHUNK)), i = 0;
  function one(tries) {
    var off = i * CHUNK;
    return readB64(f.slice(off, off + CHUNK)).then(function (b) {
      return api('fm/chunk', { path: path, name: name, b64: b, uid: uid, index: i, offset: off, last: i === n - 1 });
    }).catch(function (e) {
      if (tries > 0 && e && e.message !== 'auth' && /Server error|Failed to fetch|NetworkError|Load failed/i.test(e.message || '')) return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return one(tries - 1); });
      throw e;
    });
  }
  function next() {
    if (i >= n) return Promise.resolve();
    return one(3).then(function () { i++; if (prog) prog(Math.min(100, Math.round(i * 100 / n))); return next(); });
  }
  return next();
}
function progToast(label) {
  var t = document.createElement('div'); t.className = 'toast'; t.textContent = label; document.body.appendChild(t);
  return { set: function (p) { t.textContent = label + ' ' + p + '%'; }, done: function () { t.remove(); } };
}
function uploadMany(fl, path, done) {
  var i = 0, ok = 0;
  (function next() {
    if (i >= fl.length) { toast('Uploaded ' + ok + ' file(s)', ok ? 'ok' : 'bad'); return done && done(); }
    var f = fl[i++];
    if (f.size > BIGMAX) { toast(f.name + ' is larger than 400 MB', 'bad'); return next(); }
    var pt = progToast('Uploading ' + f.name + ' 0%');
    pt.set(0);
    uploadBig(f, path, f.name, function (p) { pt.set(p); }).then(function () { pt.done(); ok++; next(); }).catch(function (e) { pt.done(); fail(e); next(); });
  })();
}
function editFile(path) {
  api('fm/read', { path: path }).then(function (j) {
    var m = modal('<h3>Edit: ' + esc(path) + '</h3><textarea class="f ed" spellcheck="false"></textarea><div class="ma"><button class="btn" data-x>Close</button><button class="btn pri" data-s>Save changes</button></div>', true);
    var ta = $('textarea', m); ta.value = j.content;
    ta.addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); var s = ta.selectionStart; ta.value = ta.value.slice(0, s) + '\t' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = s + 1; } });
    $('[data-x]', m).onclick = function () { m.remove(); };
    $('[data-s]', m).onclick = function (e) { busy(e.target, api('fm/write', { path: path, content: ta.value })).then(function () { toast('Saved', 'ok'); }).catch(fail); };
  }).catch(fail);
}

/* ---------- images ---------- */
var IMGP = null;
function images() {
  if (IMGP === null) IMGP = ME.sites[0] || '';
  var pg = setPage(head('Images', 'Browse and manage the pictures of your website.', 'image', 'c-files') + '<div id="ix">' + loading() + '</div>');
  function load() {
    api('fm/list', { path: IMGP }).then(function (j) {
      var ims = j.items.filter(function (i) { return !i.dir && IMG_RE.test(i.name); }), dirs = j.items.filter(function (i) { return i.dir; });
      $('#ix').innerHTML = '<div class="tb"><button class="btn" data-up ' + (IMGP ? '' : 'disabled') + '>' + ic('up') + 'Up</button><button class="btn pri" data-upl>' + ic('upload') + 'Upload images</button></div><div class="bc">' + crumbs(IMGP) + '</div>' +
        (dirs.length ? '<div class="tb">' + dirs.map(function (d) { return '<button class="btn sm" data-go="' + esc((IMGP ? IMGP + '/' : '') + d.name) + '">' + ic('folder') + esc(d.name) + '</button>'; }).join('') + '</div>' : '') +
        (ims.length ? '<div class="imgs stag">' + ims.map(function (i) {
          var full = (IMGP ? IMGP + '/' : '') + i.name;
          return '<div class="im"><div class="th" data-p="' + esc(full) + '" data-sz="' + i.size + '">' + (i.size > 600000 ? ic('image') : '<span class="spin"></span>') + '</div><div class="nm">' + esc(i.name) + '<br><span class="mut">' + bytes(i.size) + '</span></div><div class="ac"><button class="btn sm" data-cp="' + esc(full) + '">Copy link</button><button class="btn sm danger" data-del="' + esc(full) + '">' + ic('trash') + '</button></div></div>';
        }).join('') + '</div>' : '<div class="card empty">No images in this folder.</div>');
      var q = $$('.th[data-p]').filter(function (t) { return +t.getAttribute('data-sz') <= 600000; });
      (function nx() { var t = q.shift(); if (!t || !document.body.contains(t)) return; var p = t.getAttribute('data-p');
        api('fm/download', { path: p }).then(function (r) {
          var ext = p.split('.').pop().toLowerCase(), mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : 'image/' + ext;
          var img = document.createElement('img'); img.alt = ''; img.src = 'data:' + mime + ';base64,' + r.b64; t.innerHTML = ''; t.appendChild(img);
        }).catch(function () { t.innerHTML = ic('image'); }).then(nx); })();
    }).catch(function (e) { fail(e); $('#ix').innerHTML = '<div class="note bad">' + esc(e.message) + '</div>'; });
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-go],[data-up],[data-upl],[data-cp],[data-del]'); if (!b) return; e.preventDefault();
    if (b.hasAttribute('data-go')) { IMGP = b.getAttribute('data-go'); return load(); }
    if (b.hasAttribute('data-up')) { IMGP = IMGP.split('/').slice(0, -1).join('/'); return load(); }
    if (b.hasAttribute('data-upl')) return pickFiles('image/*', true).then(function (fl) { uploadMany(fl, IMGP, load); });
    if (b.hasAttribute('data-cp')) { var u = siteUrl(b.getAttribute('data-cp')); return navigator.clipboard ? navigator.clipboard.writeText(u).then(function () { toast('Link copied', 'ok'); }, function () { toast(u); }) : toast(u); }
    if (b.hasAttribute('data-del')) return confirmBox('Delete this image?', 'Delete').then(function (y) { if (y) api('fm/delete', { path: b.getAttribute('data-del') }).then(load).catch(fail); });
  };
  load();
}

/* ---------- disk usage ---------- */
var DUP = '';
function disk() {
  var pg = setPage(head('Disk Usage', 'See which folders use your storage.', 'pie', 'c-files') + '<div id="dx">' + loading() + '</div>');
  function load() {
    api('fm/du', { path: DUP }).then(function (j) {
      var max = j.items.length ? j.items[0].bytes || 1 : 1, quota = ME.quota_mb * 1048576;
      $('#dx').innerHTML = '<div class="card pad" style="margin-bottom:14px"><div class="stat" style="padding:0;border:0"><div class="l"><span>Total in this folder</span><b>' + bytes(j.total) + '</b></div><div class="meter"><i style="width:' + Math.min(100, 100 * j.total / quota) + '%"></i></div><p class="mut sm" style="margin:8px 0 0">Plan storage: ' + bytes(quota) + '</p></div></div>' +
        '<div class="bc">' + crumbs(DUP) + '</div><div class="card tw"><table class="t"><thead><tr><th>Name</th><th>Size</th><th style="width:40%">Share</th></tr></thead><tbody>' + (j.items.map(function (i) {
          return '<tr><td><span class="ent ' + (i.dir ? '' : 'f') + '" ' + (i.dir ? 'data-go="' + esc((DUP ? DUP + '/' : '') + i.name) + '"' : '') + '>' + ic(i.dir ? 'folder' : 'file') + esc(i.name) + '</span></td><td>' + bytes(i.bytes) + '</td><td><div class="meter"><i style="width:' + Math.max(2, 100 * i.bytes / max) + '%"></i></div></td></tr>';
        }).join('') || '<tr><td colspan="3" class="empty">Nothing here.</td></tr>') + '</tbody></table></div>';
    }).catch(function (e) { fail(e); });
  }
  pg.onclick = function (e) { var b = e.target.closest('[data-go]'); if (!b) return; e.preventDefault(); DUP = b.getAttribute('data-go'); load(); };
  load();
}

/* ---------- backup, wizard, restore ---------- */
function backup() {
  var pg = setPage(head('Backup', 'Download a copy of your files and databases.', 'backup', 'c-files') +
    '<div class="g3 stag"><div class="card pad"><h3>Home directory</h3><p class="mut">All your websites and files as one .zip (up to 40 MB of files).</p><button class="btn pri" data-full>' + ic('dl') + 'Download full backup</button></div>' +
    '<div class="card pad"><h3>Databases</h3><p class="mut">Export a database as an .sql file.</p><div id="bdbs">' + loading() + '</div></div></div>' +
    '<div class="note" style="margin-top:16px">Free servers can lose files when they restart. Download a backup regularly. To restore, use File and Directory Restoration.</div>');
  api('db/list').then(function (j) {
    $('#bdbs').innerHTML = j.dbs.length ? j.dbs.map(function (d) { return '<div class="tb"><span class="mono">' + esc(d.db) + '</span><button class="btn sm" data-db="' + esc(d.name) + '">' + ic('dl') + 'Download</button></div>'; }).join('') : '<p class="mut">No databases yet.</p>';
  }).catch(fail);
  pg.onclick = function (e) {
    var b = e.target.closest('[data-full],[data-db]'); if (!b) return;
    if (b.hasAttribute('data-full')) busy(b, api('fm/backup')).then(function (j) { saveBlob('backup-' + ME.username + '.zip', j.b64); toast('Backup ready', 'ok'); }).catch(fail);
    else busy(b, api('db/dump', { name: b.getAttribute('data-db') })).then(function (j) { saveBlob(j.name, j.b64); }).catch(fail);
  };
}
function restoreUI(host, onDone) {
  host.innerHTML = '<div class="g3"><div class="card pad"><h3>Restore files</h3><p class="mut">Choose a .zip backup. It is extracted into the folder you pick (leave empty to restore the whole home directory from a full backup).</p><div class="fg"><div><label class="fl">Target folder</label><input class="f" id="rt" placeholder="(home directory)"></div></div><button class="btn pri" data-rf>' + ic('upload') + 'Choose .zip and restore</button></div>' +
    '<div class="card pad"><h3>Restore a database</h3><p class="mut">Import an .sql file into one of your databases.</p><div class="fg"><div><label class="fl">Database</label><select class="f" id="rd"></select></div></div><button class="btn pri" data-rd>' + ic('upload') + 'Choose .sql and import</button></div></div>';
  api('db/list').then(function (j) { $('#rd', host).innerHTML = j.dbs.length ? j.dbs.map(function (d) { return '<option value="' + esc(d.name) + '">' + esc(d.db) + '</option>'; }).join('') : '<option value="">No databases</option>'; }).catch(fail);
  host.onclick = function (e) {
    var b = e.target.closest('[data-rf],[data-rd]'); if (!b) return;
    if (b.hasAttribute('data-rf')) {
      var tgt = $('#rt', host).value.trim().replace(/^\/+|\/+$/g, '');
      pickFiles('.zip', false).then(function (fl) {
        var f = fl[0]; if (!f) return; if (f.size > BIGMAX) return toast('Zip must be 400 MB or smaller', 'bad');
        var name = 'restore-' + Date.now() + '.zip', pt = progToast('Uploading');
        uploadBig(f, tgt, name, function (p) { pt.set(p); }).then(function () { pt.done(); toast('Extracting...'); })
          .then(function () { return api('fm/unzip', { path: (tgt ? tgt + '/' : '') + name }); })
          .then(function (j) { return api('fm/delete', { path: (tgt ? tgt + '/' : '') + name }).then(function () { toast('Restored ' + j.files + ' files', 'ok'); onDone && onDone(); }); }).catch(fail);
      });
    } else {
      var n = $('#rd', host).value; if (!n) return toast('Create a database first', 'bad');
      pickFiles('.sql', false).then(function (fl) { var f = fl[0]; if (!f) return; if (f.size > 6 * 1048576) return toast('SQL file must be 6 MB or smaller', 'bad');
        readB64(f).then(function (b64) { return api('db/restore', { name: n, b64: b64 }); }).then(function () { toast('Database imported', 'ok'); onDone && onDone(); }).catch(fail); });
    }
  };
}
function restore() {
  var pg = setPage(head('File and Directory Restoration', 'Bring back files or a database from a backup you saved.', 'restore', 'c-files') + '<div id="rx"></div>');
  restoreUI($('#rx', pg));
}
function wizard() {
  var st = { step: 1, mode: '' };
  var pg = setPage(head('Backup Wizard', 'A guided way to back up or restore your account.', 'wand', 'c-files') + '<div id="wz"></div>');
  function draw() {
    var s = ['Choose action', 'Choose type', 'Finish'].map(function (n, i) { return '<span class="' + (st.step === i + 1 ? 'on' : st.step > i + 1 ? 'done' : '') + '">' + (i + 1) + '. ' + n + '</span>'; }).join('');
    var body = '';
    if (st.step === 1) body = '<div class="g3"><button class="opt" data-m="backup">' + ic('backup') + '<div><b>Back up</b><div class="mut sm">Download a copy of your data</div></div></button><button class="opt" data-m="restore">' + ic('restore') + '<div><b>Restore</b><div class="mut sm">Bring data back from a copy</div></div></button></div>';
    else if (st.step === 2) body = '<div class="g3"><button class="opt" data-t="home">' + ic('folder') + '<div><b>Home directory</b><div class="mut sm">Websites and files</div></div></button><button class="opt" data-t="db">' + ic('db') + '<div><b>MySQL databases</b><div class="mut sm">Your database content</div></div></button></div><div class="tb" style="margin-top:12px"><button class="btn" data-back>Back</button></div>';
    else body = '<div id="wf"></div><div class="tb" style="margin-top:12px"><button class="btn" data-back>Back</button></div>';
    $('#wz').innerHTML = '<div class="steps">' + s + '</div>' + body;
    if (st.step === 3) {
      var h = $('#wf');
      if (st.mode === 'restore') restoreUI(h);
      else if (st.type === 'home') { h.innerHTML = '<div class="card pad"><p>Download your whole home directory as a .zip.</p><button class="btn pri" data-full>' + ic('dl') + 'Download</button></div>'; }
      else { h.innerHTML = '<div class="card pad">' + loading() + '</div>'; api('db/list').then(function (j) { h.innerHTML = '<div class="card pad">' + (j.dbs.length ? j.dbs.map(function (d) { return '<div class="tb"><span class="mono">' + esc(d.db) + '</span><button class="btn sm" data-db="' + esc(d.name) + '">' + ic('dl') + 'Download</button></div>'; }).join('') : '<p class="mut">No databases yet.</p>') + '</div>'; }); }
    }
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-m],[data-t],[data-back],[data-full],[data-db]'); if (!b) return;
    if (b.hasAttribute('data-m')) { st.mode = b.getAttribute('data-m'); st.step = 2; return draw(); }
    if (b.hasAttribute('data-t')) { st.type = b.getAttribute('data-t'); st.step = 3; return draw(); }
    if (b.hasAttribute('data-back')) { st.step--; return draw(); }
    if (b.hasAttribute('data-full')) return busy(b, api('fm/backup')).then(function (j) { saveBlob('backup-' + ME.username + '.zip', j.b64); }).catch(fail);
    if (b.hasAttribute('data-db')) return busy(b, api('db/dump', { name: b.getAttribute('data-db') })).then(function (j) { saveBlob(j.name, j.b64); }).catch(fail);
  };
  draw();
}

/* ---------- directory privacy ---------- */
function dirpriv() {
  var pg = setPage(head('Directory Privacy', 'Protect a folder with a username and password.', 'lock', 'c-files') + '<div id="dp">' + loading() + '</div>');
  function load() {
    api('dirpriv/list').then(function (j) {
      $('#dp').innerHTML = '<form class="card pad" id="df" style="margin-bottom:16px"><h3 style="margin-bottom:12px">Protect a folder</h3><div class="g2"><div><label class="fl">Website</label><select class="f" name="site">' + ME.sites.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></div><div><label class="fl">Folder inside the website</label><input class="f" name="path" placeholder="private" required></div><div><label class="fl">Username</label><input class="f" name="user" required autocomplete="off"></div><div><label class="fl">Password</label><input class="f" name="password" type="password" required autocomplete="new-password"></div></div><div class="ma" style="justify-content:flex-start"><button class="btn pri">Save protection</button></div></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Folder</th><th>Users</th><th></th></tr></thead><tbody>' + (j.items.map(function (p) {
          return '<tr><td><span class="ent">' + ic('lock') + esc(p.site + '/' + p.path) + '</span></td><td>' + p.users.map(function (u) { return '<span class="badge ok">' + esc(u) + ' <a href="#" data-ru="' + esc(u) + '" data-s="' + esc(p.site) + '" data-p="' + esc(p.path) + '">x</a></span> '; }).join('') + '</td><td class="act"><button class="btn sm danger" data-rm data-s="' + esc(p.site) + '" data-p="' + esc(p.path) + '">Remove protection</button></td></tr>';
        }).join('') || '<tr><td colspan="3" class="empty">No protected folders yet.</td></tr>') + '</tbody></table></div><p class="mut sm" style="margin-top:10px">The folder must already exist. Visitors will be asked for the username and password before they can open it.</p>';
      $('#df').onsubmit = function (e) { e.preventDefault(); var f = e.target; busy($('button', f), api('dirpriv/set', { site: f.site.value, path: f.path.value, user: f.user.value, password: f.password.value })).then(function () { toast('Folder protected', 'ok'); load(); }).catch(fail); };
    }).catch(fail);
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-ru],[data-rm]'); if (!b) return; e.preventDefault();
    var body = { site: b.getAttribute('data-s'), path: b.getAttribute('data-p') }; if (b.hasAttribute('data-ru')) body.user = b.getAttribute('data-ru');
    api('dirpriv/remove', body).then(load).catch(fail);
  };
  load();
}

/* ---------- git ---------- */
function git() {
  var pg = setPage(head('Git Version Control', 'Deploy a website from a public Git repository.', 'git', 'c-files') + '<div id="gx">' + loading() + '</div>');
  function load() {
    api('git/list').then(function (j) {
      $('#gx').innerHTML = '<form class="card pad" id="gf" style="margin-bottom:16px"><h3 style="margin-bottom:12px">Clone a repository</h3><div class="g2"><div><label class="fl">Website</label><select class="f" name="site">' + ME.sites.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></div><div><label class="fl">Folder (optional)</label><input class="f" name="dir" placeholder="leave empty for the site root"></div></div><div class="fg" style="margin-top:12px"><div><label class="fl">Repository address</label><input class="f" name="url" placeholder="https://github.com/user/repo" required></div></div><button class="btn pri">' + ic('git') + 'Clone</button><p class="mut sm" style="margin:10px 0 0">Public repositories on GitHub, GitLab, Bitbucket or Codeberg. The target folder must be empty.</p></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Repository folder</th><th></th></tr></thead><tbody>' + (j.items.map(function (r) {
          return '<tr><td><span class="ent">' + ic('git') + esc(r.site + (r.dir ? '/' + r.dir : '')) + '</span></td><td class="act"><button class="btn sm" data-pull data-s="' + esc(r.site) + '" data-d="' + esc(r.dir) + '">' + ic('refresh') + 'Update (pull)</button></td></tr>';
        }).join('') || '<tr><td colspan="2" class="empty">No repositories yet.</td></tr>') + '</tbody></table></div>';
      $('#gf').onsubmit = function (e) { e.preventDefault(); var f = e.target; busy($('button', f), api('git/clone', { site: f.site.value, dir: f.dir.value, url: f.url.value })).then(function () { toast('Repository cloned', 'ok'); load(); }).catch(fail); };
    }).catch(fail);
  }
  pg.onclick = function (e) { var b = e.target.closest('[data-pull]'); if (!b) return; busy(b, api('git/pull', { site: b.getAttribute('data-s'), dir: b.getAttribute('data-d') })).then(function (j) { toast((j.output || 'Updated').trim().split('\n').pop().slice(0, 80), 'ok'); }).catch(fail); };
  load();
}

/* ---------- databases ---------- */
function credsModal(r, title) {
  var rows = [['Database', r.db], ['Username', r.user], ['Password', r.password], ['Host', r.host || 'localhost']];
  var m = modal('<h3>' + esc(title) + '</h3><div class="note warn">Save the password now. It is shown only once.</div>' + rows.map(function (x) { return '<div class="cr"><span class="mut">' + x[0] + '</span><code>' + esc(x[1]) + '</code><button class="btn sm" data-c="' + esc(x[1]) + '">Copy</button></div>'; }).join('') +
    '<div class="ma"><button class="btn pri" data-x>Done</button></div>');
  m.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b && navigator.clipboard) navigator.clipboard.writeText(b.getAttribute('data-c')).then(function () { toast('Copied', 'ok'); }); });
  $('[data-x]', m).onclick = function () { m.remove(); };
}
function adminerUrl(d) { return '/adminer/?server=localhost&username=' + encodeURIComponent(d.user) + '&db=' + encodeURIComponent(d.db); }
function dbs() {
  var pg = setPage(head('Manage My Databases', 'Create and manage MySQL (MariaDB) databases.', 'db', 'c-db') + '<div id="bx">' + loading() + '</div>');
  function load() {
    api('db/list').then(function (j) {
      $('#bx').innerHTML = '<form class="card pad" id="bf" style="margin-bottom:16px"><h3 style="margin-bottom:10px">Create a database</h3><div class="tb" style="margin:0"><input class="f" name="n" style="max-width:260px" placeholder="name (letters, numbers)" required><button class="btn pri">' + ic('plus') + 'Create</button><span class="mut sm">' + j.dbs.length + ' of ' + j.max + ' used. Prefix: ' + esc(ME.username) + '_</span></div></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Database / user</th><th>Size</th><th></th></tr></thead><tbody>' + (j.dbs.map(function (d) {
          return '<tr><td><span class="ent f">' + ic('db') + '<span class="mono">' + esc(d.db) + '</span></span></td><td>' + bytes(d.bytes) + '</td><td class="act"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(adminerUrl(d)) + '">' + ic('ext') + 'phpMyAdmin</a> <button class="btn sm" data-pw="' + esc(d.name) + '">' + ic('key') + 'Reset password</button> <button class="btn sm" data-dump="' + esc(d.name) + '">' + ic('dl') + 'Export</button> <button class="btn sm danger" data-del="' + esc(d.name) + '">' + ic('trash') + '</button></td></tr>';
        }).join('') || '<tr><td colspan="3" class="empty">No databases yet.</td></tr>') + '</tbody></table></div>';
      $('#bf').onsubmit = function (e) { e.preventDefault(); busy($('button', e.target), api('db/create', { name: e.target.n.value })).then(function (r) { credsModal(r, 'Database created'); load(); }).catch(fail); };
    }).catch(fail);
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-pw],[data-dump],[data-del]'); if (!b) return;
    if (b.hasAttribute('data-pw')) return confirmBox('Create a new password? Websites using the old password will stop working until you update them.', 'Reset').then(function (y) { if (y) api('db/password', { name: b.getAttribute('data-pw') }).then(function (r) { credsModal(r, 'New password'); }).catch(fail); });
    if (b.hasAttribute('data-dump')) return busy(b, api('db/dump', { name: b.getAttribute('data-dump') })).then(function (j) { saveBlob(j.name, j.b64); }).catch(fail);
    if (b.hasAttribute('data-del')) return confirmBox('Delete this database and all its data forever?', 'Delete').then(function (y) { if (y) api('db/delete', { name: b.getAttribute('data-del') }).then(load).catch(fail); });
  };
  load();
}
function dbtool() {
  var pg = setPage(head('phpMyAdmin', 'The built-in database manager (Adminer) opens your database with one click.', 'db', 'c-db') + '<div id="tx">' + loading() + '</div>');
  api('db/list').then(function (j) {
    $('#tx').innerHTML = '<div class="note">Sign in with the database username shown below and its password. Forgot it? Reset it in Manage My Databases.</div><div class="card tw"><table class="t"><tbody>' + (j.dbs.map(function (d) { return '<tr><td><span class="ent f">' + ic('db') + '<span class="mono">' + esc(d.db) + '</span></span></td><td class="act"><a class="btn pri sm" target="_blank" rel="noopener noreferrer" href="' + esc(adminerUrl(d)) + '">' + ic('ext') + 'Open</a></td></tr>'; }).join('') || '<tr><td class="empty">No databases yet. Create one first.</td></tr>') + '</tbody></table></div>';
  }).catch(fail);
}
function dbwizard() {
  var st = { step: 1, name: '' };
  var pg = setPage(head('Database Wizard', 'Create a database and its user in simple steps.', 'wand', 'c-db') + '<div id="ww"></div>');
  function draw(r) {
    var s = ['Name', 'Create', 'Connect'].map(function (n, i) { return '<span class="' + (st.step === i + 1 ? 'on' : st.step > i + 1 ? 'done' : '') + '">' + (i + 1) + '. ' + n + '</span>'; }).join('');
    var b = '';
    if (st.step === 1) b = '<form class="card pad" id="w1"><label class="fl">Database name</label><div class="tb" style="margin:0"><input class="f" name="n" style="max-width:260px" required placeholder="shop"><button class="btn pri">Next</button></div><p class="mut sm">Final name: ' + esc(ME.username) + '_name. A user with the same name is created and given full access to it.</p></form>';
    else if (st.step === 2) b = '<div class="card pad"><p>Create database <b>' + esc(ME.username + '_' + st.name) + '</b> and its user?</p><div class="tb"><button class="btn" data-bk>Back</button><button class="btn pri" data-go>Create now</button></div></div>';
    else b = '<div class="card pad"><div class="badge ok" style="margin-bottom:12px">Created</div>' + [['Database', r.db], ['Username', r.user], ['Password', r.password], ['Host', 'localhost']].map(function (x) { return '<div class="cr"><span class="mut">' + x[0] + '</span><code>' + esc(x[1]) + '</code><span></span></div>'; }).join('') + '<p class="mut sm">PHP example:</p><pre class="pre">$db = new mysqli(\'localhost\', \'' + esc(r.user) + '\', \'YOUR_PASSWORD\', \'' + esc(r.db) + '\');</pre></div>';
    $('#ww').innerHTML = '<div class="steps">' + s + '</div>' + b;
    if (st.step === 1) $('#w1').onsubmit = function (e) { e.preventDefault(); st.name = e.target.n.value.trim(); st.step = 2; draw(); };
  }
  pg.onclick = function (e) {
    var b = e.target.closest('[data-bk],[data-go]'); if (!b) return;
    if (b.hasAttribute('data-bk')) { st.step = 1; return draw(); }
    busy(b, api('db/create', { name: st.name })).then(function (r) { st.step = 3; draw(r); }).catch(fail);
  };
  draw();
}

/* ---------- WordPress ---------- */
function wp() {
  var pg = setPage(head('WordPress Management', 'Install WordPress on one of your websites.', 'wp', 'c-dom') + '<div id="wx">' + loading() + '</div>');
  function load() {
    api('wp/list').then(function (j) {
      $('#wx').innerHTML = '<form class="card pad" id="wf" style="margin-bottom:16px"><h3 style="margin-bottom:12px">Install WordPress</h3><div class="g2"><div><label class="fl">Website</label><select class="f" name="site">' + ME.sites.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></div><div><label class="fl">Folder (optional)</label><input class="f" name="dir" placeholder="blog, or leave empty"></div></div><div class="ma" style="justify-content:flex-start"><button class="btn pri">' + ic('wp') + 'Install</button></div><p class="mut sm" style="margin:6px 0 0">Downloads the latest WordPress, creates a database automatically and gives you the setup page. Needs one free database in your plan. Permalinks use the plain format on this hosting.</p></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Installations</th><th></th></tr></thead><tbody>' + (j.items.map(function (i) {
          var base = (ME.has_base ? 'https://' + i.site + '.' + ME.base + '/' : ME.origin + '/s/' + encodeURIComponent(i.site) + '/') + (i.dir ? encodeURIComponent(i.dir) + '/' : '');
          return '<tr><td><span class="ent f">' + ic('wp') + esc(i.site + (i.dir ? '/' + i.dir : '')) + '</span></td><td class="act"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(base) + '">View site</a> <a class="btn sm pri" target="_blank" rel="noopener noreferrer" href="' + esc(base + 'wp-admin/') + '">Admin</a></td></tr>';
        }).join('') || '<tr><td colspan="2" class="empty">No WordPress installations found.</td></tr>') + '</tbody></table></div>';
      $('#wf').onsubmit = function (e) {
        e.preventDefault(); var f = e.target;
        busy($('button', f), api('wp/install', { site: f.site.value, dir: f.dir.value })).then(function (r) {
          var m = modal('<h3>WordPress downloaded</h3><p>Open the setup page to choose your site title, admin username and password.</p><div class="ma"><button class="btn" data-x>Later</button><a class="btn pri" target="_blank" rel="noopener noreferrer" href="' + esc(r.url) + '">Open setup page</a></div>');
          $('[data-x]', m).onclick = function () { m.remove(); }; load();
        }).catch(fail);
      };
    }).catch(fail);
  }
  load();
}

/* ---------- domains / sites ---------- */
function domains() {
  var pg = setPage(head('Domains', 'Your websites and their addresses.', 'globe', 'c-dom') + '<div id="mx">' + loading() + '</div>');
  function load() {
    api('me').then(function (m) {
      ME = m;
      $('#mx').innerHTML = '<form class="card pad" id="sf" style="margin-bottom:16px"><h3 style="margin-bottom:10px">Add a website</h3><div class="tb" style="margin:0"><input class="f" name="n" style="max-width:260px" required placeholder="mysite"><button class="btn pri">' + ic('plus') + 'Add</button><span class="mut sm">' + m.sites.length + ' of ' + m.max_sites + ' used</span></div></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Website</th><th>Address</th><th>Type</th><th></th></tr></thead><tbody>' + m.sites.map(function (s, i) {
          var u = m.has_base ? 'https://' + s + '.' + m.base + '/' : m.origin + '/s/' + s + '/';
          return '<tr><td><span class="ent f">' + ic('globe') + esc(s) + '</span></td><td><a target="_blank" rel="noopener noreferrer" href="' + esc(u) + '">' + esc(u.replace(/^https?:\/\//, '')) + '</a>' + '</td><td>' + (m.has_base ? '<select class="f" data-md="' + esc(s) + '" style="min-width:130px"><option value="standard"' + (m.fw && m.fw[s] ? '' : ' selected') + '>Standard</option><option value="auto"' + (m.fw && m.fw[s] === 'auto' ? ' selected' : '') + '>Auto (finds index.php)</option><option value="laravel"' + (m.fw && m.fw[s] === 'laravel' ? ' selected' : '') + '>Public folder (Laravel, CodeIgniter)</option><option value="root"' + (m.fw && m.fw[s] === 'root' ? ' selected' : '') + '>Index.php at root</option></select>' : '<span class="mut sm">Standard</span>') + '</td><td class="act"><a class="btn sm" href="#/files" data-f="' + esc(s) + '">Files</a> ' + (m.sites.length > 1 ? '<button class="btn sm danger" data-del="' + esc(s) + '">' + ic('trash') + '</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><div class="note" style="margin-top:14px">Want your own domain name (for example mybrand.com)? Domain registration and connecting it is done by the PRIME HOST team. Open a support ticket from your dashboard.</div>';
      $('#sf').onsubmit = function (e) { e.preventDefault(); busy($('button', e.target), api('site/create', { name: e.target.n.value.trim().toLowerCase() })).then(function () { toast('Website added', 'ok'); load(); }).catch(fail); };
    }).catch(fail);
  }
  pg.onchange = function (e) {
    var m = e.target.closest('[data-md]'); if (!m) return;
    var mode = m.value;
    (mode !== 'standard' && mode !== 'auto' ? confirmBox(mode === 'laravel' ? 'This mode serves the "public" folder of this website and sends every address to public/index.php. Upload your project first. Turn it on?' : 'This mode serves the website folder itself, sends every address to index.php, and blocks app, system, writable, vendor and similar folders. Turn it on?', 'Turn on') : Promise.resolve(true)).then(function (y) {
      if (!y) return load();
      api('site/mode', { site: m.getAttribute('data-md'), mode: mode }).then(function () { toast(mode === 'standard' ? 'Standard mode is on' : 'Framework mode is on', 'ok'); load(); }).catch(function (er) { fail(er); load(); });
    });
  };
  pg.onclick = function (e) {
    var f = e.target.closest('[data-f]'); if (f) { FM.path = f.getAttribute('data-f'); return; }
    var b = e.target.closest('[data-del]'); if (!b) return;
    confirmBox('Delete the website "' + b.getAttribute('data-del') + '" and all its files?', 'Delete').then(function (y) { if (y) api('site/delete', { name: b.getAttribute('data-del') }).then(load).catch(fail); });
  };
  load();
}

/* ---------- redirects ---------- */
function redirects() {
  var pg = setPage(head('Redirects', 'Send visitors from one address to another.', 'redirect', 'c-dom') + '<div id="rdx">' + loading() + '</div>');
  function load() {
    api('redirect/list').then(function (j) {
      $('#rdx').innerHTML = '<form class="card pad" id="rf" style="margin-bottom:16px"><h3 style="margin-bottom:12px">Add a redirect</h3><div class="g2"><div><label class="fl">Website</label><select class="f" name="site">' + ME.sites.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></div><div><label class="fl">Type</label><select class="f" name="code"><option value="301">Permanent (301)</option><option value="302">Temporary (302)</option></select></div><div><label class="fl">From path</label><input class="f" name="src" placeholder="/old-page" required></div><div><label class="fl">To (address or path)</label><input class="f" name="dst" placeholder="https://example.com/new or /new-page" required></div></div><div class="ma" style="justify-content:flex-start"><button class="btn pri">' + ic('plus') + 'Add redirect</button></div></form>' +
        '<div class="card tw"><table class="t"><thead><tr><th>Website</th><th>From</th><th>To</th><th>Type</th><th></th></tr></thead><tbody>' + (j.items.map(function (r) {
          return '<tr><td>' + esc(r.site) + '</td><td class="mono">' + esc(r.src) + '</td><td class="mono">' + esc(r.dst) + '</td><td>' + r.code + '</td><td class="act"><button class="btn sm danger" data-s="' + esc(r.site) + '" data-p="' + esc(r.src) + '">' + ic('trash') + '</button></td></tr>';
        }).join('') || '<tr><td colspan="5" class="empty">No redirects yet.</td></tr>') + '</tbody></table></div>';
      $('#rf').onsubmit = function (e) { e.preventDefault(); var f = e.target; busy($('button', f), api('redirect/add', { site: f.site.value, src: f.src.value, dst: f.dst.value, code: +f.code.value })).then(function () { toast('Redirect added', 'ok'); load(); }).catch(fail); };
    }).catch(fail);
  }
  pg.onclick = function (e) { var b = e.target.closest('[data-p]'); if (b) api('redirect/delete', { site: b.getAttribute('data-s'), src: b.getAttribute('data-p') }).then(load).catch(fail); };
  load();
}

/* ---------- SEO ---------- */
function seo() {
  var pg = setPage(head('Search Engine Optimization', 'Check your homepage and create sitemap.xml and robots.txt.', 'chart', 'c-dom') +
    '<div class="card pad" style="margin-bottom:16px"><div class="tb" style="margin:0"><select class="f" id="ss" style="max-width:260px">' + ME.sites.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select><button class="btn pri" data-an>' + ic('chart') + 'Analyze</button><button class="btn" data-gen>' + ic('file') + 'Generate sitemap and robots.txt</button></div></div><div id="sr"></div>');
  pg.onclick = function (e) {
    var b = e.target.closest('[data-an],[data-gen]'); if (!b) return; var site = $('#ss').value;
    if (b.hasAttribute('data-gen')) return busy(b, api('seo/generate', { site: site })).then(function (j) { toast('Created sitemap.xml with ' + j.urls + ' page(s) and robots.txt', 'ok'); }).catch(fail);
    $('#sr').innerHTML = loading();
    busy(b, api('seo/analyze', { site: site })).then(function (j) {
      var col = j.score >= 80 ? 'var(--ok)' : j.score >= 50 ? 'var(--warn)' : 'var(--bad)';
      $('#sr').innerHTML = '<div class="card pad"><div class="tb" style="gap:22px;flex-wrap:nowrap;align-items:center"><div class="ring"><svg width="120" height="120" viewBox="0 0 120 120"><circle class="bgc" cx="60" cy="60" r="50"/><circle class="fg2" cx="60" cy="60" r="50" style="stroke:' + col + '"/></svg><b>' + j.score + '</b></div><div><h3>SEO score</h3><p class="mut" style="margin:4px 0 0">' + esc(j.title || 'No title found') + '</p></div></div>' +
        j.checks.map(function (c) { return '<div class="chk"><span class="' + (c.ok ? 'ok' : 'bad') + '">' + ic(c.ok ? 'check' : 'x') + '</span><div><b>' + esc(c.key) + '</b><div class="mut sm">' + esc(c.detail) + '</div></div></div>'; }).join('') + '</div>';
      setTimeout(function () { var r = $('.fg2'); if (r) r.style.strokeDashoffset = String(314 - 314 * j.score / 100); }, 60);
    }).catch(function (e) { $('#sr').innerHTML = ''; fail(e); });
  };
}

/* ---------- monitoring ---------- */
function monitor(check) {
  var pg = setPage(head('Site Quality Monitoring', 'Uptime and speed of your websites, checked every 5 minutes.', 'pulse', 'c-dom') + '<div class="tb"><button class="btn pri" data-ck>' + ic('refresh') + 'Check now</button></div><div id="mn">' + loading() + '</div>');
  function load(ck) {
    api('monitor/get', { check: !!ck }).then(function (j) {
      $('#mn').innerHTML = '<div class="g3 stag">' + j.items.map(function (i) {
        var l = i.last, up = l && l[1] >= 200 && l[1] < 400;
        var mx = Math.max.apply(null, i.samples.map(function (s) { return s[2]; }).concat([100]));
        return '<div class="card pad"><div class="tb" style="margin-bottom:8px"><b>' + esc(i.site) + '</b><span class="sp"></span>' + (l ? '<span class="badge ' + (up ? 'ok' : 'bad') + '">' + (up ? 'Online' : 'Down') + '</span>' : '<span class="badge warn">Waiting</span>') + '</div>' +
          '<div class="spk">' + (i.samples.map(function (s) { var ok = s[1] >= 200 && s[1] < 400; return '<i class="' + (ok ? '' : 'x') + '" style="height:' + Math.max(22, Math.round(100 * (ok ? s[2] / mx : 1))) + '%" title="' + s[2] + ' ms"></i>'; }).join('') || '<span class="mut sm">No checks yet. Press Check now.</span>') + '</div>' +
          '<div class="tb" style="margin:10px 0 0;gap:18px"><div><div class="mut sm">Uptime</div><b>' + (i.uptime == null ? '-' : i.uptime + '%') + '</b></div><div><div class="mut sm">Avg. speed</div><b>' + (i.avg_ms == null ? '-' : i.avg_ms + ' ms') + '</b></div><div><div class="mut sm">Last check</div><b>' + (l ? esc(new Date(l[0] * 1000).toLocaleTimeString()) : '-') + '</b></div></div></div>';
      }).join('') + '</div><p class="mut sm" style="margin-top:12px">History is kept while the server is running and starts again after a restart.</p>';
    }).catch(fail);
  }
  pg.onclick = function (e) { var b = e.target.closest('[data-ck]'); if (b) busy(b, new Promise(function (r) { load(true); r(); })); };
  load(true);
}

/* ---------- errors, password ---------- */
function errors() {
  var pg = setPage(head('Error Log', 'The latest PHP errors of your websites.', 'list', 'c-files') + '<div class="tb"><button class="btn" data-r>' + ic('refresh') + 'Reload</button></div><div id="el">' + loading() + '</div>');
  function load() { api('fm/logs').then(function (j) { $('#el').innerHTML = '<pre class="pre">' + esc(j.log || 'No errors recorded. Good news.') + '</pre>'; }).catch(fail); }
  pg.onclick = function (e) { if (e.target.closest('[data-r]')) load(); };
  load();
}
function password() {
  var pg = setPage(head('Password and Security', 'Change the password of this control panel.', 'key', 'c-set') +
    '<form class="card pad" id="pf" style="max-width:460px"><div class="fg"><div><label class="fl">Current password</label><input class="f" type="password" name="o" required autocomplete="current-password"></div><div><label class="fl">New password</label><input class="f" type="password" name="n" required minlength="6" autocomplete="new-password"></div><div><label class="fl">Repeat new password</label><input class="f" type="password" name="r" required autocomplete="new-password"></div></div><button class="btn pri">Change password</button><p class="mut sm" style="margin:12px 0 0">This changes only the panel sign-in. Opening the panel from your dashboard keeps working. Your service password shown in the dashboard can be reset there.</p></form>');
  $('#pf', pg).onsubmit = function (e) {
    e.preventDefault(); var f = e.target; if (f.n.value !== f.r.value) return toast('The new passwords do not match', 'bad');
    busy($('button', f), api('password', { old: f.o.value, new: f.n.value })).then(function (j) { sessionStorage.setItem(TK, j.token); f.reset(); toast('Password changed', 'ok'); }).catch(fail);
  };
}

/* ---------- router ---------- */
var VIEWS = { '/files': files, '/images': images, '/dirpriv': dirpriv, '/disk': disk, '/backup': backup, '/wizard': wizard, '/git': git, '/restore': restore, '/errors': errors,
  '/dbtool': dbtool, '/dbs': dbs, '/dbwizard': dbwizard, '/wp': wp, '/domains': domains, '/redirects': redirects, '/seo': seo, '/monitor': monitor, '/password': password };
function route() {
  if (!ME) return;
  var r = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  $$('.nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-r') === r); });
  var v = VIEWS[r];
  document.title = (r === '/' ? 'Tools' : (PAGES[r] || {}).title || 'Panel') + ' | Control Panel';
  window.scrollTo(0, 0);
  try { if (v) v(); else { if (r !== '/') location.hash = '#/'; home(); } } catch (e) { setPage('<div class="note bad">Something went wrong. Reload the page.</div>'); }
}
function start() {
  api('me').then(function (m) { ME = m; shell(); route(); }).catch(function (e) { if (e.message !== 'auth') loginView(e.message); });
}
window.addEventListener('hashchange', route);
(function () {
  try { if (localStorage.getItem('ph_cp_theme') === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); } catch (e) { /* ignore */ }
  var h = location.hash;
  if (h.indexOf('#sso=') === 0) {
    var tok = h.slice(5); history.replaceState(null, '', location.pathname);
    pub('/cp/sso', { token: tok }).then(function (j) { if (j.ok) { sessionStorage.setItem(TK, j.token); start(); } else loginView(j.error || ''); }).catch(function () { loginView('Could not sign in. Try again.'); });
  } else if (sessionStorage.getItem(TK)) start(); else loginView('');
})();
})();
