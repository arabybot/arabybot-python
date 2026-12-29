#!/bin/bash
# real.sh <contao> <name>: a whole Contao site with the extension in it
set -e
C=$1; N=$2; W=$PWD; export COMPOSER_NO_INTERACTION=1
composer create-project --no-install --no-progress -q "contao/managed-edition:$C.*" "site-$N"
cd "site-$N"
composer config repositories.wa "{\"type\":\"path\",\"url\":\"$W/bundle\",\"options\":{\"symlink\":false}}"
composer require --no-progress -W "arabybot/contao-whatsapp:@dev" terminal42/notification_center > c.log 2>&1 || grep -A25 "could not be resolved" c.log
mysql -uroot -proot -h127.0.0.1 -e "DROP DATABASE IF EXISTS c_$N; CREATE DATABASE c_$N CHARACTER SET utf8mb4" 2>/dev/null
V=$(mysql -uroot -proot -h127.0.0.1 -Ne 'select version()' 2>/dev/null)
printf 'APP_ENV=prod\nAPP_SECRET=0123456789abcdef0123456789abcdef\nDATABASE_URL="mysql://root:root@127.0.0.1:3306/c_%s?serverVersion=%s&charset=utf8mb4"\nMAILER_DSN=null://null\nDNS_MAPPING=[]\n' "$N" "${V%%-*}" > .env.local
mkdir -p src config; cp "$W/look/FakeHttp.php" "$W/look/SendCommand.php" src/; cp "$W/look/services.yaml" config/services.yaml
composer dump-autoload -q; php vendor/bin/contao-console cache:clear -q
C="php vendor/bin/contao-console"
$C contao:migrate -n --no-backup 2>&1 | tail -4
$C contao:migrate -n --no-backup --dry-run 2>&1 | tail -4
$C contao:user:create --username=admin --name=Admin --email=admin@example.org --password=trial-pass-2026 --language=en --admin -n 2>&1 | tail -2
mysql -uroot -proot -h127.0.0.1 "c_$N" < "$W/look/rows.sql" 2>&1 | grep -v Warning || true
$C app:send +491701234567 "Ada Lovelace"
$C app:send "0170 1234567" "$(printf 'Two\nlines & <b>')"
$C app:send "" "Nobody"
echo "--- what left"; cat var/sent.log
echo "--- the log"; mysql -uroot -proot -h127.0.0.1 "c_$N" -Ne 'select action,func,text from tl_log order by id desc limit 3' 2>/dev/null
cat > router.php <<'P'
<?php
$f = __DIR__.'/public'.parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (is_file($f)) { return false; }
$_SERVER['SCRIPT_NAME'] = '/index.php'; $_SERVER['SCRIPT_FILENAME'] = __DIR__.'/public/index.php';
require __DIR__.'/public/index.php';
P
PHP_CLI_SERVER_WORKERS=4 php -d memory_limit=1G -S 127.0.0.1:8080 -t public router.php > server.log 2>&1 &
S=$!; sleep 3
(cd "$W/look" && node look.mjs "$N") || { echo "the browser failed"; tail -5 server.log; }
kill $S 2>/dev/null || true; fuser -k 8080/tcp 2>/dev/null || true; sleep 1
