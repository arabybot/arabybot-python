#!/bin/bash
# A real store of the given version, then test/store.mjs in a browser: test/store.sh 4.1.0.4 8.3
set -eu
V=$1; PHP=$2; HERE=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); NAME=oc-${V//./}
curl -sSfL -o "$W/oc.zip" "https://github.com/opencart/opencart/releases/download/$V/${3:-opencart-$V.zip}"; unzip -q "$W/oc.zip" -d "$W/src"
UP=$(dirname "$(find "$W/src" -path '*/upload/index.php' | head -1)"); cp "$UP/config-dist.php" "$UP/config.php"; cp "$UP/admin/config-dist.php" "$UP/admin/config.php"; chmod -R a+rwX "$UP"
docker build -q -t ocphp:$PHP - > /dev/null <<D
FROM php:$PHP-cli
RUN apt-get update -qq && apt-get install -y -qq libpng-dev libjpeg-dev libzip-dev > /dev/null && docker-php-ext-configure gd --with-jpeg > /dev/null && docker-php-ext-install mysqli gd zip > /dev/null
D
docker network create oc > /dev/null 2>&1 || true
docker rm -f db web cap cap-db > /dev/null 2>&1 || true
docker run -d --name db --network oc -e MARIADB_ROOT_PASSWORD=pass -e MARIADB_DATABASE=opencart mariadb:10.11 --sql-mode= > /dev/null
for i in $(seq 60); do docker exec db mariadb -uroot -ppass -e 'select 1' opencart > /dev/null 2>&1 && break; sleep 1; done
docker run -d --name web --network oc -p 8080:8080 -e PHP_CLI_SERVER_WORKERS=6 -v "$UP":/shop -w /shop ocphp:$PHP php -d error_reporting=E_ALL -d display_errors=0 -d log_errors=1 -d opcache.enable=0 -S 0.0.0.0:8080 -t /shop > /dev/null
docker exec web php install/cli_install.php install --username admin --password admin1234 --email shop@example.com --http_server http://localhost:8080/ --db_driver mysqli --db_hostname db --db_username root --db_password pass --db_database opencart --db_port 3306 --db_prefix oc_ | tail -1
docker exec web rm -rf install
# A Cap server for the third service; shop and browser both know it as cap.test
export CAP_ADMIN_KEY=$(openssl rand -hex 24)
docker run -d --name cap-db --network oc valkey/valkey:9-alpine > /dev/null
docker run -d --name cap --network oc --network-alias cap.test -p 127.0.0.1:3000:3000 -e ADMIN_KEY="$CAP_ADMIN_KEY" -e VALKEY_URL=redis://cap-db:6379 -e CAP_UPDATE_CHECK=0 tiago2/cap:4 > /dev/null
for i in $(seq 60); do curl -sf -o /dev/null http://127.0.0.1:3000/health && break; sleep 1; done
OC=$V node "$HERE/test/store.mjs" "${SHOTS:-}" || { docker logs web 2>&1 | grep -v 'Accepted\|Closing\|\[200\]' | tail -15; docker exec web sh -c 'tail -5 system/storage/logs/error.log 2>/dev/null' || true; exit 1; }
docker exec web sh -c 'cat system/storage/logs/error.log 2>/dev/null' | grep -i "turnstile\|hcaptcha" | sort | uniq -c || true
