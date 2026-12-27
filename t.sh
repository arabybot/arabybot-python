D="$PWD"
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
mk() { mkdir -p w/$1; echo in > w/$1/index.html; echo ajax > w/$1/admin-ajax.php; }
mk a; mk b; mk c; mk d
base='AuthType Basic\nAuthName "Private area"\nAuthUserFile /pw.txt\nRequire valid-user\n'
printf "$base"'<Files admin-ajax.php>\n    Require all granted\n</Files>\n' > w/a/.htaccess
printf "$base"'<Files admin-ajax.php>\n    Require all granted\n    Satisfy any\n</Files>\n' > w/b/.htaccess
printf 'AuthType Basic\nAuthName "Private area"\nAuthUserFile /nothing-here\nRequire valid-user\n' > w/c/.htaccess
printf 'server { listen 80; root /w; location /d/ { auth_basic "Private area"; auth_basic_user_file /pw.txt; } location ~ \\.php$ { return 200 "php ran\\n"; } location /c/ { auth_basic "x"; auth_basic_user_file /nothing-here; } }\n' > n.conf
cat n.conf
chmod -R a+rX w pw.txt
docker run -d --name web1 -p 8081:80 -v "$D/w:/usr/local/apache2/htdocs:ro" -v "$D/pw.txt:/pw.txt:ro" httpd:2.4 sh -c "sed -i 's/AllowOverride None/AllowOverride All/; s/#LoadModule access_compat/LoadModule access_compat/' conf/httpd.conf; httpd-foreground" > /dev/null
docker run -d --name web2 -p 8082:80 -v "$D/w:/w:ro" -v "$D/pw.txt:/pw.txt:ro" -v "$D/n.conf:/etc/nginx/conf.d/default.conf:ro" nginx:latest > /dev/null
docker run -d --name web3 -p 8083:5000 -v "$D/pw.txt:/pw.txt:ro" -e REGISTRY_AUTH=htpasswd -e REGISTRY_AUTH_HTPASSWD_REALM=x -e REGISTRY_AUTH_HTPASSWD_PATH=/pw.txt registry:2 > /dev/null
docker run -d --name web4 -p 8084:5000 -v "$D/pw.txt:/pw.txt:ro" -e REGISTRY_AUTH=htpasswd -e REGISTRY_AUTH_HTPASSWD_REALM=x -e REGISTRY_AUTH_HTPASSWD_PATH=/pw.txt registry:3 > /dev/null
sleep 8
echo "apache Files+granted ajax $(code localhost:8081/a/admin-ajax.php) index $(code localhost:8081/a/index.html)"
echo "apache Files+both ajax $(code localhost:8081/b/admin-ajax.php) index $(code localhost:8081/b/index.html)"
echo "apache wrong path $(code -u apr1:just-a-test-123 localhost:8081/c/index.html) without $(code localhost:8081/c/index.html)"
echo "nginx folder $(code localhost:8082/d/index.html) php inside it $(code localhost:8082/d/admin-ajax.php) wrong path $(code -u apr1:just-a-test-123 localhost:8082/c/index.html)"
for p in 8083 8084; do for u in bcrypt apr1 sha; do echo "registry $p $u right=$(code -u $u:just-a-test-123 localhost:$p/v2/) wrong=$(code -u $u:nope localhost:$p/v2/)"; done; done
