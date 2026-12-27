D="$PWD"
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
mk() { mkdir -p w/$1; echo in > w/$1/index.html; echo ajax > w/$1/admin-ajax.php; echo users > w/$1/users.php; }
mk e; mk f
H='AuthType Basic\nAuthName "Private area"\nAuthUserFile /pw.txt\n'
printf "$H"'Require valid-user\n\nSetEnvIf Request_URI "^/e/admin-ajax\\.php$" open_file\nOrder deny,allow\nDeny from all\nAllow from env=open_file\nSatisfy any\n' > w/e/.htaccess
printf "$H"'SetEnvIf Request_URI "^/f/admin-ajax\\.php$" open_file\n<RequireAny>\n    Require env open_file\n    Require valid-user\n</RequireAny>\n' > w/f/.htaccess
cat w/e/.htaccess w/f/.htaccess
chmod -R a+rX w pw.txt
docker run -d --name web1 -p 8081:80 -v "$D/w:/usr/local/apache2/htdocs:ro" -v "$D/pw.txt:/pw.txt:ro" httpd:2.4 sh -c "sed -i 's/AllowOverride None/AllowOverride All/' conf/httpd.conf; httpd-foreground" > /dev/null
sleep 5
docker exec web1 grep -n access_compat conf/httpd.conf
for d in e f; do
  echo "apache $d ajax $(code localhost:8081/$d/admin-ajax.php) index $(code localhost:8081/$d/index.html) users $(code localhost:8081/$d/users.php) trick $(code "localhost:8081/$d/users.php/admin-ajax.php") query $(code "localhost:8081/$d/users.php?x=/admin-ajax.php") with name $(code -u bcrypt:just-a-test-123 localhost:8081/$d/index.html)"
done
docker logs web1 2>&1 | grep -i -E 'error|denied' | tail -4
