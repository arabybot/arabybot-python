#!/bin/bash
# A real WordPress (PHP-FPM and MariaDB in Docker) behind a Caddy that was built with the module: CADDY=./caddy test/run.sh
set -u
cd "$(dirname "$0")"
db=(-e WORDPRESS_DB_HOST=127.0.0.1 -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=test-only -e WORDPRESS_DB_NAME=wordpress)
docker run -q -d --name db --network host -e MARIADB_ROOT_PASSWORD=test-only -e MARIADB_DATABASE=wordpress mariadb:11.4 > /dev/null
sudo mkdir -p /srv/wordpress
docker run -q -d --name wp --network host "${db[@]}" -v /srv/wordpress:/var/www/html wordpress:php8.4-fpm > /dev/null
for _ in $(seq 40); do
	docker run -q --rm --network host --user 33:33 -v /srv/wordpress:/var/www/html "${db[@]}" wordpress:cli wp core install \
		--url=http://127.0.0.1:8000 --title="Guard test" --admin_user=sara --admin_password=right-password-1 \
		--admin_email=sara@example.com --skip-email && break
	sleep 3
done
docker exec wp sh -c 'mkdir -p wp-content/uploads/cache && echo "<?php echo 1;" | tee wp-content/uploads/shell.php > wp-content/uploads/cache/index.php
	echo photo > wp-content/uploads/photo.txt; echo x > wp-config.php.bak; echo x > .env'
sudo chmod -R a+rX /srv/wordpress
"$CADDY" run --config Caddyfile > /tmp/caddy.log 2>&1 &
trap 'kill $!' EXIT
python3 run.py
code=$?
grep -o '"logger":"http.handlers.wordpress_guard".*' /tmp/caddy.log | head -4
exit $code
