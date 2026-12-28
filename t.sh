exec 2>&1
cd "$GITHUB_WORKSPACE" 2>/dev/null; W=$PWD
git clone -q https://github.com/CrazyChaoz/coco-r-js /tmp/coco && cd /tmp/coco && git checkout -q 4957cffc1dc8c92293c67f8da61f200fc826b287
sed -i 's/Int8Array/Uint8Array/g' Scanner.ts; npm install --silent --no-audit --no-fund >/dev/null 2>&1; npx tsc >/dev/null 2>&1
cd $W; mkdir -p src/expression
echo "== Coco/R for TypeScript"
node /tmp/coco/Coco.js ./src/Htaccess.atg -frames ./frames -o ./src
node /tmp/coco/Coco.js ./src/Expression.atg -frames ./frames -o ./src/expression
echo "== compile"
/tmp/coco/node_modules/.bin/tsc --target es2020 --module commonjs --lib es2020 --outDir js src/*.ts src/expression/*.ts 2>&1 | head -30
mkdir -p ../out/src/expression; cp src/Parser.ts src/Scanner.ts ../out/src/; cp src/expression/*.ts ../out/src/expression/; cp -r js ../out/js
echo "== the grammars with the original Coco/R for Java"
B=https://ssw.jku.at/Research/Projects/Coco/Java; for f in Coco.jar Scanner.frame Parser.frame; do curl -s -o /tmp/$f $B/$f; done
mkdir -p /tmp/j; for g in Htaccess Expression; do cp src/$g.atg /tmp/j/; java -jar /tmp/Coco.jar /tmp/j/$g.atg -frames /tmp | tail -12; done
echo "== a real Apache"
sudo apt-get update -q >/dev/null; sudo apt-get install -yq apache2 >/dev/null 2>&1; apache2 -v | head -1
sudo a2enmod -q rewrite headers expires access_compat include substitute auth_basic authn_file authz_user authz_host authz_groupfile autoindex dir mime setenvif env filter deflate alias negotiation proxy >/dev/null
printf '<Directory /var/www/html>\nAllowOverride All\nOptions All\n</Directory>\n' | sudo tee /etc/apache2/conf-enabled/t.conf >/dev/null
sudo systemctl restart apache2; sudo chmod -R a+rX /var/log/apache2; sudo chmod 777 /var/www/html
mkdir -p real; G=https://raw.githubusercontent.com
curl -sf -o real/joomla $G/joomla/joomla-cms/HEAD/htaccess.txt; curl -sf -o real/drupal $G/drupal/drupal/HEAD/.htaccess; curl -sf -o real/laravel $G/laravel/laravel/HEAD/public/.htaccess
curl -sf -o real/h5bp $G/h5bp/server-configs-apache/HEAD/dist/.htaccess; curl -sf -o real/magento $G/magento/magento2/HEAD/.htaccess; curl -sf -o real/opencart $G/opencart/opencart/HEAD/upload/.htaccess.txt
curl -sf -o real/nextcloud $G/nextcloud/server/HEAD/.htaccess; curl -sf -o real/mediawiki $G/wikimedia/mediawiki/HEAD/images/.htaccess; curl -sf -o real/codeigniter $G/codeigniter4/CodeIgniter4/HEAD/public/.htaccess; curl -sf -o real/phpmyadmin $G/phpmyadmin/phpmyadmin/HEAD/resources/.htaccess; curl -sf -o real/grav $G/getgrav/grav/HEAD/.htaccess; curl -sf -o real/yourls $G/thelia/thelia/HEAD/web/.htaccess; curl -sf -o real/typo3 $G/TYPO3/typo3/HEAD/typo3/sysext/install/Resources/Private/FolderStructureTemplateFiles/root-htaccess; curl -sf -o real/october $G/octobercms/october/HEAD/.htaccess; curl -sf -o real/bolt $G/kirby/HEAD/x; curl -sf -o real/kirby $G/getkirby/plainkit/HEAD/.htaccess; curl -sf -o real/dokuwiki $G/dokuwiki/dokuwiki/HEAD/.htaccess.dist; curl -sf -o real/concrete $G/bagisto/bagisto/HEAD/public/.htaccess
ls real | tr '\n' ' '; sudo setfacl -m u:$USER:r /var/log/apache2/error.log 2>/dev/null; sudo chmod a+r /var/log/apache2/error.log
timeout 100 node test/apache.js
exit 0
