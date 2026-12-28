node gen.mjs make; H=$(node -e 'const L=JSON.parse(require("fs").readFileSync("ours.json"));for(const k of ["phpass","wp","md5"])console.log(L.find(x=>x.kind===k&&x.p==="Tr0ub4dor&3").h)'); set -- $H; P=$1; W=$2; M=$3
docker network create n >/dev/null; docker run -d --name db --network n -e MARIADB_ROOT_PASSWORD=r -e MARIADB_DATABASE=w mariadb:11.4 >/dev/null 2>&1; docker run -d --name redis --network n redis:7 >/dev/null 2>&1; sleep 15
docker run -d --name wp -p 8080:80 --network n -e WORDPRESS_DB_HOST=db -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=r -e WORDPRESS_DB_NAME=w wordpress:latest >/dev/null 2>&1; sleep 8
docker exec wp sh -c 'curl -sL -o /wp https://github.com/wp-cli/wp-cli/releases/download/v2.12.0/wp-cli-2.12.0.phar; chmod +x /wp; cd /var/www/html; php /wp --allow-root core install --url=http://localhost:8080 --title=T --admin_user=owner --admin_password=first-pass-1 --admin_email=a@x.test --skip-email | tail -1; chown -R www-data: /var/www/html'
wp(){ docker exec -w /var/www/html wp php /wp --allow-root "$@"; }
wp option update siteurl http://localhost:8080; wp option update home http://localhost:8080
sql(){ docker exec -i db mariadb -uroot -pr w -vv -e "$1" 2>&1 | grep -E 'Query OK|Rows matched|ERROR'; }
login(){ : > jar; curl -s -c jar -b jar -o /dev/null http://localhost:8080/wp-login.php; curl -s -c jar -b jar -o o.html -w '%{http_code} -> %{redirect_url}\n' --data-urlencode "log=owner" --data-urlencode "pwd=$1" --data-urlencode "wp-submit=Log In" --data-urlencode "testcookie=1" http://localhost:8080/wp-login.php; }
admin(){ curl -s -b "$1" -o /dev/null -w "dashboard with $1: %{http_code} -> %{redirect_url}\n" http://localhost:8080/wp-admin/; }
login first-pass-1 >/dev/null; echo "--- 1. sign in with the first password"; login first-pass-1; cp jar old.jar; admin old.jar
echo "--- 2. phpass by SQL"; sql "UPDATE \`wp_users\` SET \`user_pass\` = '$P' WHERE \`user_login\` = 'owner';"; admin old.jar; echo "old password:"; login first-pass-1; echo "new password:"; login 'Tr0ub4dor&3'; admin jar
echo "--- 3. md5 by SQL"; sql "UPDATE \`wp_users\` SET \`user_pass\` = '$M' WHERE \`user_login\` = 'owner';"; login 'Tr0ub4dor&3'; wp db query 'select user_pass from wp_users' --skip-column-names 2>/dev/null || docker exec db mariadb -uroot -pr w -N -e 'select user_pass from wp_users'
echo "--- 4. wrong prefix or name"; sql "UPDATE \`wp_users\` SET \`user_pass\` = '$P' WHERE \`user_login\` = 'ownr';"; sql "UPDATE \`wpx_users\` SET \`user_pass\` = '$P' WHERE \`user_login\` = 'owner';"
echo "--- 5. with Redis object cache"; wp user update owner --user_pass=first-pass-1 --skip-email 2>&1 | tail -1; wp config set WP_REDIS_HOST redis | tail -1; wp plugin install redis-cache --activate 2>&1 | tail -1; wp redis enable 2>&1 | tail -1; docker exec wp chown -R www-data: /var/www/html
login first-pass-1; admin jar; sql "UPDATE \`wp_users\` SET \`user_pass\` = '$W' WHERE \`user_login\` = 'owner';"; echo "new password while the cache still holds the user:"; login 'Tr0ub4dor&3'; echo "old password:"; login first-pass-1; docker exec redis redis-cli FLUSHALL; echo "new password after emptying the cache:"; login 'Tr0ub4dor&3'
echo "--- 6. other ways"; wp user update owner --user_pass='Another-1' --skip-email 2>&1 | tail -1; login Another-1; wp user list --fields=ID,user_login,roles
wp eval 'echo wp_hash_password("x"),"\n";'; echo "--- 7. an older WordPress with the new hash: see wphr2"
true
