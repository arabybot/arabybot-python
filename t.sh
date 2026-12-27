D="$PWD"; mkdir -p w/private; echo in > w/private/index.html; echo out > w/index.html
printf 'AuthType Basic\nAuthName "Private area"\nAuthUserFile /pw.txt\nRequire valid-user\n' > w/private/.htaccess
printf 'server { listen 80; root /w; location /private/ { auth_basic "Private area"; auth_basic_user_file /pw.txt; } }\n' > n.conf
chmod -R a+rX w pw.txt
try() { for u in bcrypt apr1 sha; do echo "$1 $u right=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:just-a-test-123" http://localhost:$2/private/) wrong=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:nope" http://localhost:$2/private/)"; done; echo "$1 open page $(curl -s http://localhost:$2/) none=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:$2/private/)"; }
docker run -d --name web1 -p 8081:80 -v "$D/w:/usr/local/apache2/htdocs:ro" -v "$D/pw.txt:/pw.txt:ro" httpd:2.4 sh -c "sed -i 's/AllowOverride None/AllowOverride All/' conf/httpd.conf; httpd-foreground" 
sleep 6
docker logs web1 2>&1 | tail -5
try httpd 8081
