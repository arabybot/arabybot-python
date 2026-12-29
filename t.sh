mkdir -p ../out
( cd p && npm pack >/dev/null 2>&1 ); npm init -y >/dev/null; npm pkg set type=module; npm i typedoc typescript playwright ./p/typedoc-plugin-htaccess-1.0.0.tgz >/dev/null 2>&1; npm ls typedoc 2>&1 | tail -3
( cd en; npx typedoc --out ../docs ); cat docs/.htaccess; cp docs/.htaccess ../out/htaccess.txt; cp docs/404.html ../out/404.html
sudo apt-get install -y apache2 >/dev/null 2>&1; apache2 -v | head -1; sudo a2enmod headers deflate rewrite >/dev/null
printf '<Directory /var/www/html>\nAllowOverride All\nRequire all granted\n</Directory>\n' | sudo tee /etc/apache2/conf-enabled/z.conf >/dev/null
sudo cp -r docs /var/www/html/docs; sudo chmod -R a+rX /var/www/html; echo 'home' | sudo tee /var/www/html/index.html >/dev/null; sudo apache2ctl configtest 2>&1 | tail -1; sudo service apache2 restart >/dev/null 2>&1; sleep 2
S=$(grep -o 'assets/style.css?cache=[0-9]*' docs/index.html | head -1); echo "style: $S"
U="/docs/ /docs/index.html /docs/$S /docs/assets/icons.svg /docs/functions/ /docs/functions/findOrder.html /docs/functions/oldFind.html /docs/my%20page.html /docs/classes/a\$b.html /docs/nothing.html /docs/a/b/c"
echo "== plain Apache"; bash get.sh $U
echo "== WordPress and https rules in the folder above"; printf 'RewriteEngine On\nRewriteCond %%{HTTP:X-Old} yes\nRewriteRule ^(.*)$ https://localhost/$1 [R=301,L]\nRewriteBase /\nRewriteRule ^index\\.php$ - [L]\nRewriteCond %%{REQUEST_FILENAME} !-f\nRewriteCond %%{REQUEST_FILENAME} !-d\nRewriteRule . /index.php [L]\n' | sudo tee /var/www/html/.htaccess; echo '<title>WordPress</title>' | sudo tee /var/www/html/index.php >/dev/null
bash get.sh $U; echo "https rule above still works: $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H 'X-Old: yes' http://localhost/docs/index.html)"
echo "== second build keeps one block"; ( cd en; npx typedoc --out ../docs --cleanOutputDir false --htaccessNoIndex >/dev/null ); grep -c 'BEGIN typedoc' docs/.htaccess; grep -n 'X-Robots\|X-Own' docs/.htaccess
echo "== no address"; ( cd en; npx typedoc --options ./no.json --out ../docs2 ) 2>&1 | grep -v '^$' | head -8; ls docs2 | tr '\n' ' '
sudo tail -5 /var/log/apache2/error.log | cut -c1-200
true
