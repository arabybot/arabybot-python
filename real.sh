#!/bin/bash
set -e
C=$1; N=$2; W=$PWD; export COMPOSER_NO_INTERACTION=1
composer create-project --no-install --no-progress -q "contao/managed-edition:$C.*" "site-$N"
cd "site-$N"
composer config repositories.wa "{\"type\":\"path\",\"url\":\"$W/bundle\",\"options\":{\"symlink\":false}}"
composer require --no-progress -W "arabyhost/contao-domain-expiry:@dev" > c.log 2>&1 || grep -A25 "could not be resolved" c.log
mysql -uroot -proot -h127.0.0.1 -e "DROP DATABASE IF EXISTS c_$N; CREATE DATABASE c_$N CHARACTER SET utf8mb4" 2>/dev/null
V=$(mysql -uroot -proot -h127.0.0.1 -Ne 'select version()' 2>/dev/null)
printf 'APP_ENV=prod\nAPP_SECRET=0123456789abcdef0123456789abcdef\nDATABASE_URL="mysql://root:root@127.0.0.1:3306/c_%s?serverVersion=%s&charset=utf8mb4"\nMAILER_DSN=null://null\n' "$N" "${V%%-*}" > .env.local
mkdir -p src config system/config; cp "$W/look/FakeHttp.php" "$W/look/FakeMail.php" src/; cp "$W/look/services.yaml" config/services.yaml
printf "<?php\n\n### INSTALL SCRIPT START ###\n\$GLOBALS['TL_CONFIG']['adminEmail'] = 'Admin [admin@example.org]';\n### INSTALL SCRIPT STOP ###\n" > system/config/localconfig.php
composer dump-autoload -q; C="php vendor/bin/contao-console"; $C cache:clear -q
$C contao:migrate -n --no-backup 2>&1 | tail -3
$C contao:migrate -n --no-backup --dry-run 2>&1 | tail -3
$C contao:user:create --username=admin --name=Admin --email=admin@example.org --password=trial-pass-2026 --language=en --admin -n 2>&1 | tail -2
mysql -uroot -proot -h127.0.0.1 "c_$N" < "$W/look/rows.sql" 2>&1 | grep -v Warning || true
$C domain-expiry:check --mail --fail-under=3 || echo "exit code $?"
$C domain-expiry:check --mail | tail -2
echo "--- the email"; cat var/sent.log
echo "--- the daily job"; $C contao:cron 'ArabyHost\ContaoDomainExpiry\Cron\CheckCron' --force 2>&1 | tail -3; $C debug:container --tag=contao.cronjob 2>/dev/null | grep -i arabyhost || true
$C debug:config domain_expiry 2>&1 | tail -18
cp "$W/router.php" .
mysql -uroot -proot -h127.0.0.1 "c_$N" < "$W/look/show.sql" 2>&1 | grep -v Warning || true
PHP_CLI_SERVER_WORKERS=4 php -d memory_limit=1G -S 127.0.0.1:8080 -t public router.php > server.log 2>&1 &
S=$!; sleep 3
(cd "$W/look" && node look.mjs "$N") || { echo "the browser failed"; tail -5 server.log; }
kill $S 2>/dev/null || true; fuser -k 8080/tcp 2>/dev/null || true; sleep 1
