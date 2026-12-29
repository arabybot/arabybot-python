#!/bin/bash
# A real store of the given version with a stand-in for ArabyBot's address, then test/store.mjs in a browser: test/store.sh 4.1.0.4 8.3
# With "fpm" as the third word the store runs on PHP-FPM behind Caddy, else on PHP's own small server.
set -eu
V=$1; PHP=$2; export FPM=${3:-}; HERE=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); mkdir "$W/calls"
curl -sSfL -o "$W/oc.zip" "https://github.com/opencart/opencart/releases/download/$V/opencart-$V.zip"; unzip -q "$W/oc.zip" -d "$W/src"
UP=$(dirname "$(find "$W/src" -path '*/upload/index.php' | head -1)"); cp "$UP/config-dist.php" "$UP/config.php"; cp "$UP/admin/config-dist.php" "$UP/admin/config.php"; chmod -R a+rwX "$UP"
openssl req -x509 -newkey rsa:2048 -nodes -days 3 -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com -keyout "$W/calls/k.pem" -out "$W/calls/c.pem" 2> /dev/null; chmod -R a+rwX "$W/calls"
docker build -q -t ocwa:$PHP$FPM - > /dev/null <<D
FROM php:$PHP-${FPM:-cli}
RUN apt-get update -qq || { sed -i 's/deb.debian.org/archive.debian.org/; /security/d; /updates/d' /etc/apt/sources.list && apt-get update -qq -o Acquire::Check-Valid-Until=false; }
RUN apt-get install -y -qq libpng-dev libjpeg-dev libzip-dev > /dev/null && docker-php-ext-configure gd --with-jpeg > /dev/null && docker-php-ext-install mysqli gd zip > /dev/null
D
docker network create oc > /dev/null 2>&1 || true
docker rm -f db web api front > /dev/null 2>&1 || true
docker pull -q node:22-alpine > /dev/null; docker run -d --name api --network oc --network-alias app.arabybot.com -v "$W/calls":/calls -v "$HERE/test":/t:ro node:22-alpine node /t/standin.mjs > /dev/null
docker pull -q mariadb:10.11 > /dev/null
docker run -d --name db --network oc -e MARIADB_ROOT_PASSWORD=pass -e MARIADB_DATABASE=opencart mariadb:10.11 --sql-mode= > /dev/null
for i in $(seq 60); do docker exec db mariadb -uroot -ppass -e 'select 1' opencart > /dev/null 2>&1 && break; sleep 1; done
if [ -n "$FPM" ]; then
  printf ':8080 {\n root * /shop\n php_fastcgi web:9000\n file_server\n}\n' > "$W/Caddyfile"; docker pull -q caddy:2-alpine > /dev/null
  docker run -d --name front --network oc -p 8080:8080 -v "$UP":/shop:ro -v "$W/Caddyfile":/etc/caddy/Caddyfile:ro caddy:2-alpine > /dev/null; RUN='exec php-fpm -d error_reporting=E_ALL -d display_errors=0 -d log_errors=1'; PORT=
else RUN='exec php -d error_reporting=E_ALL -d display_errors=0 -d log_errors=1 -d opcache.enable=0 -S 0.0.0.0:8080 -t /shop'; PORT='-p 8080:8080'; fi
docker run -d --name web --network oc $PORT -e PHP_CLI_SERVER_WORKERS=6 -v "$UP":/shop -v "$W/calls/c.pem":/usr/local/share/ca-certificates/standin.crt:ro -w /shop ocwa:$PHP$FPM sh -c "update-ca-certificates > /dev/null 2>&1; $RUN" > /dev/null
sleep 2
docker exec web php install/cli_install.php install --username admin --password admin1234 --email shop@example.com --http_server http://localhost:8080/ --db_driver mysqli --db_hostname db --db_username root --db_password pass --db_database opencart --db_port 3306 --db_prefix oc_ | tail -1
docker exec web rm -rf install
CODE=0; OC=$V CALLS="$W/calls" node "$HERE/test/store.mjs" "${SHOTS:-}" || CODE=1
echo "-- what PHP and OpenCart wrote about this extension"; { docker logs web 2>&1; docker exec web sh -c 'cat system/storage/logs/error.log 2>/dev/null || true'; } | grep -i "arabybot" | grep -v '\]: [A-Z]* /\|Accepted\|sendmail\|"[A-Z]* /' | sed 's/user_token=[a-z0-9]*/…/g' | sort | uniq -c | head -20 || true
[ $CODE = 0 ] || { docker logs web 2>&1 | grep -iv 'Accepted\|Closing\|\[200\]\|\[302\]\|ar.png\|Development Server' | sed 's/user_token=[a-z0-9]*/…/g' | tail -15; docker logs api 2>&1 | tail -5; }
exit $CODE
