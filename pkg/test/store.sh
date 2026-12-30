#!/bin/bash
# A real shop from PrestaShop's own image with a stand-in for ArabyBot's address, then test/store.mjs in a browser:
#   test/store.sh 9.2.x-8.4-apache        with the "-fpm" images PHP runs as FPM behind Caddy
set -eu
TAG=$1; case $TAG in 9.*) ADMIN=admin;; *) ADMIN=backoffice;; esac;  HERE=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); mkdir "$W/calls"; case $TAG in *-fpm) export FPM=1;; *) export FPM=;; esac
openssl req -x509 -newkey rsa:2048 -nodes -days 3 -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com -keyout "$W/calls/k.pem" -out "$W/calls/c.pem" 2> /dev/null; chmod -R a+rwX "$W/calls"
docker network create ps > /dev/null 2>&1 || true
docker rm -f db web api front > /dev/null 2>&1 || true; docker volume rm shop > /dev/null 2>&1 || true
docker pull -q node:22-alpine > /dev/null; docker run -d --name api --network ps --network-alias app.arabybot.com -v "$W/calls":/calls -v "$HERE/test":/t:ro node:22-alpine node /t/standin.mjs > /dev/null
docker pull -q mariadb:10.11 > /dev/null; docker pull -q prestashop/prestashop:$TAG > /dev/null
docker run -d --name db --network ps -e MARIADB_ROOT_PASSWORD=pass -e MARIADB_DATABASE=prestashop mariadb:10.11 > /dev/null
for i in $(seq 60); do docker exec db mariadb -uroot -ppass -e 'select 1' prestashop > /dev/null 2>&1 && break; sleep 1; done
PORT='-p 8080:80'; [ -z "$FPM" ] || PORT=
docker run -d --name web --network ps $PORT -v shop:/var/www/html -v "$W/calls/c.pem":/usr/local/share/ca-certificates/standin.crt:ro \
  -e DB_SERVER=db -e DB_USER=root -e DB_PASSWD=pass -e DB_NAME=prestashop -e PS_INSTALL_AUTO=1 -e PS_DOMAIN=localhost:8080 -e PS_FOLDER_ADMIN=$ADMIN -e PS_FOLDER_INSTALL=installed \
  -e PS_LANGUAGE=en -e PS_COUNTRY=FR -e PS_ENABLE_SSL=0 -e ADMIN_MAIL=owner@example.com -e ADMIN_PASSWD=Prestashop-demo-1 prestashop/prestashop:$TAG > /dev/null
if [ -n "$FPM" ]; then
  printf ':80 {\n root * /var/www/html\n @back {\n  path /backoffice/*\n  not file\n }\n rewrite @back /backoffice/index.php\n php_fastcgi web:9000\n file_server\n}\n' > "$W/Caddyfile"; docker pull -q caddy:2-alpine > /dev/null
  docker run -d --name front --network ps -p 8080:80 -v shop:/var/www/html:ro -v "$W/Caddyfile":/etc/caddy/Caddyfile:ro caddy:2-alpine > /dev/null
fi
for i in $(seq 150); do docker logs web 2>&1 | grep -q "Starting web server\|installation failed" && break; sleep 3; done
docker logs web 2>&1 | grep -iE "installation failed|error" | head -5 || true
[ $ADMIN = backoffice ] || docker exec web sh -c 'mv admin[0-9]* backoffice'   # PrestaShop 9 gives the folder a random name by itself
docker exec web update-ca-certificates > /dev/null 2>&1 || true
Q() { docker exec db mariadb -uroot -ppass prestashop -e "$1"; }
Q "UPDATE ps_configuration SET value='3' WHERE name='PS_MAIL_METHOD'; UPDATE ps_configuration SET value='0' WHERE name IN ('PS_REWRITING_SETTINGS','PS_CANONICAL_REDIRECT')"
docker exec -u www-data web php -d memory_limit=1G -r 'define("_PS_ADMIN_DIR_", "/var/www/html/backoffice"); $_SERVER["HTTP_HOST"]="localhost:8080"; $_SERVER["REQUEST_METHOD"]="GET"; require "/var/www/html/config/config.inc.php"; foreach (["AdminKernel", "AppKernel"] as $k) { if (is_file("/var/www/html/app/$k.php")) { require_once "/var/www/html/app/$k.php"; $kernel = new $k("prod", false); $kernel->boot(); break; } } foreach (["ar", "fr"] as $l) { try { $r = Language::getIdByIso($l) ?: Language::downloadAndInstallLanguagePack($l); echo $l, " ", is_array($r) ? implode(" ; ", $r) : ($r ? "ok" : "no"), "\n"; } catch (Throwable $e) { echo $l, " ", get_class($e), " ", $e->getMessage(), " ", basename($e->getFile()), ":", $e->getLine(), "\n"; } } echo "PrestaShop ", _PS_VERSION_, ", PHP ", PHP_VERSION, "\n";' 2>&1 | tail -6 | cut -c1-400 || true
docker exec web sh -c 'rm -rf var/cache/prod/* var/cache/dev/*; chown -R www-data: var' || true
CODE=0; SHOP=$TAG CALLS="$W/calls" node "$HERE/test/store.mjs" "${SHOTS:-}" || CODE=1
echo "-- what PHP and PrestaShop wrote about this module"; { docker logs web 2>&1; docker exec web sh -c 'cat var/logs/*.log 2>/dev/null || true'; Q "SELECT message FROM ps_log WHERE message LIKE '%ArabyBot%'"; } | grep -iE "arabybotwhatsapp|ArabyBot WhatsApp" | grep -v '"[A-Z]* /\|Successful\|successful' | sed 's/_token=[A-Za-z0-9_-]*/…/g; s/^\[[^]]*\] *//' | cut -c1-400 | sort | uniq -c | head -20 || true
[ $CODE = 0 ] || { docker logs web 2>&1 | grep -v '" 200 \|" 302 ' | tail -12 | cut -c1-600; docker exec web sh -c 'tail -n 6 var/logs/*.log' 2>/dev/null | cut -c1-900; docker logs api 2>&1 | tail -5; }
exit $CODE
