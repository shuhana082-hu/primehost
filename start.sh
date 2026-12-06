#!/bin/bash
# Entry point. Uses the permanent disk at /data when you attach one (Render paid Disk), otherwise the temporary disk.
set -e
export PORT="${PORT:-10000}"
export HOSTING_ROOT=/srv/hosting
if [ -d /data ] && touch /data/.w 2>/dev/null; then
  mkdir -p /data/hosting /data/mysql
  export HOSTING_ROOT=/data/hosting
  if [ ! -L /var/lib/mysql ]; then
    [ -d /data/mysql/mysql ] || cp -a /var/lib/mysql/. /data/mysql/ 2>/dev/null || true
    rm -rf /var/lib/mysql && ln -s /data/mysql /var/lib/mysql
  fi
  chown -R mysql:mysql /data/mysql
  echo "Permanent disk found: data will survive restarts."
else
  echo "NOTE: no permanent disk. Accounts and files are rebuilt/empty after a restart."
fi
mkdir -p /run/mysqld /run/php /run/php-hosting "$HOSTING_ROOT"
chown mysql:mysql /run/mysqld
envsubst '${PORT}' < /etc/nginx/nginx.conf.tpl > /etc/nginx/nginx.conf
[ -d /var/lib/mysql/mysql ] || mysql_install_db --user=mysql --datadir=/var/lib/mysql >/dev/null
[ -n "${HOST_KEY:-}" ] || echo "WARNING: HOST_KEY is not set. The panel cannot control this server."
exec /usr/bin/supervisord -n -c /etc/supervisor/supervisord.conf
