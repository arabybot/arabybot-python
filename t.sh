sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y fonts-noto-core php-mysql 2>&1 | tail -1
npm init -y >/dev/null 2>&1; npm i playwright 2>&1 | tail -1; npx playwright install --with-deps chromium 2>&1 | tail -1
docker run -d --name maria -e MARIADB_ROOT_PASSWORD=test -e MARIADB_DATABASE=shop -p 3307:3306 mariadb:11.8 >/dev/null 2>&1
mkdir -p www/adminer-plugins; curl -sL -o www/index.php https://github.com/vrana/adminer/releases/download/v6.3.4/adminer-6.3.4.php; cp garbled-text.php www/adminer-plugins/
( cd www; php -S 127.0.0.1:8099 >/dev/null 2>&1 & )
for i in $(seq 1 60); do docker exec maria mariadb -uroot -ptest shop -e 'select 1' >/dev/null 2>&1 && break; sleep 2; done
php data.php mysql > m.sql; docker exec -i maria mariadb -uroot -ptest --default-character-set=utf8mb4 shop < m.sql
timeout 90 node a.mjs
true
