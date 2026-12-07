# FG TM HOSTING - server (Ubuntu, Nginx, PHP-FPM, MariaDB, Adminer, Agent). All files sit in the repo root.
FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      nginx php-fpm php-cli php-mysql php-curl php-mbstring php-xml php-zip php-gd php-intl \
      mariadb-server adminer supervisor gettext-base ca-certificates curl unzip zip procps passwd \
      python3 git \
    && rm -rf /var/lib/apt/lists/*

COPY . /tmp/repo

RUN set -e; R=/tmp/repo; \
    cp $R/nginx.conf.tpl /etc/nginx/nginx.conf.tpl; \
    cp $R/mariadb.cnf /etc/mysql/mariadb.conf.d/99-fgtm.cnf; \
    cp $R/supervisord.conf /etc/supervisor/conf.d/fgtm.conf; \
    cp $R/php-fpm-main.conf /etc/php/8.3/fpm/php-fpm.conf; \
    cp $R/php-www.conf /etc/php/8.3/fpm/pool.d/www.conf; \
    cp $R/start.sh /usr/local/bin/start.sh; \
    mkdir -p /opt/fgtm-agent /etc/nginx/hosting.d/paths /etc/nginx/hosting.d/hosts /run/php /run/php-hosting /srv/hosting /run/mysqld; \
    cp $R/agent.py $R/fmworker.py $R/cpapi.py /opt/fgtm-agent/; \
    mkdir -p /usr/share/prime-panel; cp $R/cpanel.html $R/cpanel.css $R/cpanel.js /usr/share/prime-panel/; \
    chmod +x /usr/local/bin/start.sh; \
    chown mysql:mysql /run/mysqld; \
    rm -rf /tmp/repo /etc/nginx/sites-enabled/default

EXPOSE 10000
CMD ["/usr/local/bin/start.sh"]
