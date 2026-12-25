#!/bin/bash
# Two sites with the demo, on a clean machine with PHP and MySQL: bash tests/start.sh <folder> [version of WordPress]
# Arabic on 127.0.0.1:8081, English on 127.0.0.1:8082. DEMO_PASSWORD is the password of the user "demo".
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd); AT=$1; VERSION=${2:-latest}
mkdir -p "$AT"; cd "$AT"
[ -f wp ] || curl -sfL -o wp https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar
bash "$HERE/build.sh" > /dev/null
port=8081
for lang in ar en; do
  mkdir -p $lang; run() { php "$AT/wp" --path="$AT/$lang" --allow-root "$@"; }
  mysql -h127.0.0.1 -uroot -proot -e "DROP DATABASE IF EXISTS wp_$lang; CREATE DATABASE wp_$lang" 2> /dev/null
  run core download --version="$VERSION" --force --quiet
  run config create --dbname=wp_$lang --dbuser=root --dbpass=root --dbhost=127.0.0.1 --force --quiet --extra-php <<'PHP'
define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );
define( 'WP_DEVELOPMENT_MODE', 'theme' );
define( 'DISABLE_WP_CRON', true );
PHP
  run core install --url=http://127.0.0.1:$port --title=Demo --admin_user=demo --admin_password="$DEMO_PASSWORD" --admin_email=demo@example.com --skip-email --quiet
  for o in home siteurl; do run option update $o http://127.0.0.1:$port --quiet; done
  if [ $lang = ar ]; then run language core install ar --activate; fi
  run theme install "$HERE/dist/barqiya.zip" --force --activate --quiet
  run eval-file "$HERE/tests/seed.php" $lang
  (cd $lang && PHP_CLI_SERVER_WORKERS=4 nohup php "$AT/wp" --allow-root server --host=127.0.0.1 --port=$port > "$AT/$lang.log" 2>&1 &)
  port=$((port + 1))
done
for p in 8081 8082; do for i in $(seq 40); do curl -s -o /dev/null http://127.0.0.1:$p/ && break; sleep 0.5; done; done
echo ready
