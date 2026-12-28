node gen.mjs make; chmod 777 . ; chmod 666 ours.json; docker network create n >/dev/null
docker run -d --name db --network n -e MARIADB_ROOT_PASSWORD=r -e MARIADB_DATABASE=w mariadb:11.4 >/dev/null; sleep 20
i=0; for v in 5.9-php7.4 6.4-php8.2 6.7-php8.3 6.8-php8.3 6.9-php8.4 latest; do i=$((i+1)); echo "=== wordpress:$v"
  docker run -d --name wp$i --network n -v $PWD:/w -e WORDPRESS_DB_HOST=db -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=r -e WORDPRESS_DB_NAME=w -e WORDPRESS_TABLE_PREFIX=t${i}_ wordpress:$v-apache >/dev/null 2>&1 || docker run -d --name wp$i --network n -v $PWD:/w -e WORDPRESS_DB_HOST=db -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=r -e WORDPRESS_DB_NAME=w -e WORDPRESS_TABLE_PREFIX=t${i}_ wordpress:$v
  sleep 6; docker exec wp$i sh -c 'curl -sL -o /wp https://github.com/wp-cli/wp-cli/releases/download/v2.12.0/wp-cli-2.12.0.phar; cd /var/www/html; php /wp --allow-root core install --url=http://x.test --title=T --admin_user=owner --admin_password=first-pass-1 --admin_email=a@x.test --skip-email 2>&1 | tail -1; php /wp --allow-root eval-file /w/wp.php 2>&1 | grep -v Deprecated; php /wp --allow-root eval-file /w/sign.php 2>&1 | grep -v Deprecated'
done
for f in wp-*.json; do node gen.mjs check $f; done
true
