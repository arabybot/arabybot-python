sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y fonts-noto-core fonts-noto-cjk sqlite3 php-sqlite3 php-pgsql php-mysql 2>&1 | tail -1; php -v | head -1; php -m | tr '\n' ' '
npm init -y >/dev/null 2>&1; npm i playwright 2>&1 | tail -1; npx playwright install --with-deps chromium 2>&1 | tail -1
docker run -d --name maria -e MARIADB_ROOT_PASSWORD=test -e MARIADB_DATABASE=shop -p 3307:3306 mariadb:11.8 >/dev/null 2>&1
docker run -d --name mysql -e MYSQL_ROOT_PASSWORD=test -e MYSQL_DATABASE=shop -p 3308:3306 mysql:8.4 >/dev/null 2>&1
docker run -d --name pg -e POSTGRES_PASSWORD=test -e POSTGRES_DB=shop -p 5433:5432 postgres:17 >/dev/null 2>&1
for v in 6.3.4 5.4.1; do mkdir -p www/$v/adminer-plugins; curl -sL -o www/$v/index.php https://github.com/vrana/adminer/releases/download/v$v/adminer-$v.php; ls -la www/$v/index.php; cp garbled-text.php www/$v/adminer-plugins/
echo '<?php class AdminerTestLogin { function login($l, $p) { return true; } }' > www/$v/adminer-plugins/test-login.php; done
mkdir -p www/old && cp -r www/6.3.4/. www/old/ && echo '<?php return array(new AdminerGarbledText("windows-1256"));' > www/old/adminer-plugins.php
( cd www; php -S 127.0.0.1:8099 > ../../out/php.log 2>&1 & )
for i in $(seq 1 60); do docker exec maria mariadb -uroot -ptest shop -e 'select 1' >/dev/null 2>&1 && docker exec mysql mysql -uroot -ptest shop -h127.0.0.1 -e 'select 1' >/dev/null 2>&1 && docker exec pg psql -U postgres shop -c 'select 1' >/dev/null 2>&1 && break; sleep 2; done
fill() { php data.php mysql > m.sql; php data.php pgsql > p.sql; php data.php sqlite > s.sql
for c in "maria mariadb" "mysql mysql"; do set -- $c; docker exec $1 $2 -uroot -ptest -e 'drop database if exists shop; create database shop character set utf8mb4' 2>&1 | grep -v Warn; docker exec -i $1 $2 -uroot -ptest --default-character-set=utf8mb4 shop < m.sql 2>&1 | grep -v Warn; done
docker exec pg psql -q -U postgres shop -c 'drop table if exists customers, other, posts, clients'; docker exec -i pg psql -q -U postgres shop < p.sql; rm -f shop.sqlite; sqlite3 shop.sqlite < s.sql; }
Q="select id, kind, case when name = want then 'ok' else 'DIFFERENT' end as state, name from"
QM="select id, kind, case when binary name = binary want then 'ok' else 'DIFFERENT' end as state, left(replace(name, char(10), ' '),60) from"
check() { for t in customers other posts; do echo "== $1 maria $t"; docker exec maria mariadb -uroot -ptest --default-character-set=utf8mb4 -N shop -e "$QM $t"; echo "== $1 mysql $t"; docker exec mysql mysql -uroot -ptest --default-character-set=utf8mb4 -N shop -e "$QM $t" 2>/dev/null; echo "== $1 pg $t"; docker exec pg psql -U postgres -At shop -c "$Q $t order by id"; echo "== $1 sqlite $t"; sqlite3 shop.sqlite "$Q $t"; done; }
fill; check before > ../out/before.txt; timeout 200 node a.mjs 6.3.4 2>&1; check after > ../out/after.txt; grep -c DIFFERENT ../out/before.txt ../out/after.txt; grep -E '==|DIFFERENT' ../out/after.txt
fill; timeout 200 node a.mjs 5.4.1 2>&1; check after > ../out/after5.txt; grep -E '==|DIFFERENT' ../out/after5.txt
docker network create n >/dev/null; docker network connect n maria; docker run -d --name adm --network n -p 8081:8080 -e ADMINER_PLUGINS=garbled-text -v "$PWD/garbled-text.php:/var/www/html/plugins/garbled-text.php:ro" adminer >/dev/null 2>&1; sleep 4; docker logs adm 2>&1 | tail -3; docker exec adm php -r 'echo PHP_VERSION, " ", ICONV_IMPL, "\n";'
mkdir -p dk && cp garbled-text.php dk/; docker run -d --name adm2 --network n -p 8082:8080 -v "$PWD/dk:/var/www/html/adminer-plugins:ro" adminer >/dev/null 2>&1; sleep 2
fill; timeout 60 node d.mjs 2>&1
grep -iE 'warning|notice|deprecated|fatal' ../out/php.log | sort | uniq -c | head
true
