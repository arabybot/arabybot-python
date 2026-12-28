#!/bin/bash
# A real WordPress, a real clamd and real uploads. Run on a machine made for it (Ubuntu with MySQL): bash tests/e2e.sh <php version of Docker's image>
PHP=${1:-8.5}; HERE=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); SITE=http://127.0.0.1:8088; FAILED=0
EICAR='X5O!P%@AP[4\PZX54(P^)7CC)7}$'EICAR-STANDARD-ANTIVIRUS-TEST-FILE'!$H+H*'
ok() { if [ "$1" = yes ]; then echo "ok   $2"; else echo "FAIL $2"; FAILED=1; fi; }
has() { case "$1" in *"$2"*) ok yes "$3" ;; *) ok no "$3 | got: $(printf %s "$1" | tr '\n' ' ' | cut -c1-400)" ;; esac; }
hasnot() { case "$1" in *"$2"*) ok no "$3 | got: $(printf %s "$1" | tr '\n' ' ' | cut -c1-400)" ;; *) ok yes "$3" ;; esac; }

# clamd with one signature of our own, so it starts in a second
sudo systemctl stop clamav-freshclam clamav-daemon clamav-daemon.socket 2>/dev/null
sudo find /var/lib/clamav -name '*.c?d' -delete
printf 'Test.Eicar:0:*:%s\n' "$(printf %s "$EICAR" | od -An -tx1 | tr -d ' \n')" | sudo tee /var/lib/clamav/e2e.ndb > /dev/null
sudo mkdir -p /etc/systemd/system/clamav-daemon.service.d
printf '[Unit]\nConditionPathExistsGlob=\n' | sudo tee /etc/systemd/system/clamav-daemon.service.d/e2e.conf > /dev/null
sudo systemctl daemon-reload
clamd_on() { sudo systemctl start clamav-daemon.socket clamav-daemon; for _ in $(seq 60); do clamdscan --ping 1 > /dev/null 2>&1 && return; sleep 0.5; done; echo "clamd did not start"; exit 1; }
clamd_off() { sudo systemctl stop clamav-daemon clamav-daemon.socket; sudo rm -f /run/clamav/clamd.ctl; }

# WordPress
printf 'FROM php:%s-cli\nRUN (apt-get update -q && apt-get install -yq --no-install-recommends libpng-dev && docker-php-ext-install mysqli gd) > /dev/null 2>&1\n' "$PHP" | docker build -q -t "wp-php:$PHP" - > /dev/null
in_php() { docker run --rm -i --network host -v "$W:$W" -v /run/clamav:/run/clamav -v /var/run/mysqld:/var/run/mysqld -u "$(id -u):$(id -g)" -e HOME="$W" -w "$W/site" "wp-php:$PHP" "$@"; }
wp() { in_php php -d memory_limit=512M "$W/wp.phar" "$@"; }
curl -sSL https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar -o "$W/wp.phar"; curl -sSL https://wordpress.org/latest.tar.gz | tar xz -C "$W"; mv "$W/wordpress" "$W/site"
sudo systemctl start mysql; mysql -uroot -proot -e 'DROP DATABASE IF EXISTS wp; CREATE DATABASE wp;' 2>/dev/null
wp config create --dbname=wp --dbuser=root --dbpass=root --dbhost=127.0.0.1 --quiet
wp config set WP_DEBUG true --raw --quiet; wp config set WP_DEBUG_LOG "$W/debug.log" --quiet; wp config set WP_DEBUG_DISPLAY false --raw --quiet; wp config set WP_ENVIRONMENT_TYPE local --quiet
wp core install --url=$SITE --title=Test --admin_user=admin --admin_password=admin --admin_email=a@example.com --skip-email --quiet
wp rewrite structure '/%postname%/' --quiet
wp core is-installed || { echo "WordPress was not installed"; exit 1; }
echo "WordPress $(wp core version), PHP $(in_php php -r 'echo PHP_VERSION;'), $(clamd --version)"
CF7=latest-stable; [ "$PHP" = 7.4 ] && CF7=5.9.8 # the last one for PHP 7.4
curl -sSL https://downloads.wordpress.org/plugin/contact-form-7.$CF7.zip -o "$W/cf7.zip"; unzip -q "$W/cf7.zip" -d "$W/site/wp-content/plugins"; wp plugin activate contact-form-7 --quiet
mkdir -p "$W/site/wp-content/mu-plugins"; cp "$HERE/clamd-upload-check.php" "$W/site/wp-content/mu-plugins/"
cat > "$W/site/wp-content/mu-plugins/z-dump.php" <<'P'
<?php
add_action( 'clamd_upload_check_result', function ( ...$what ) { error_log( 'HOOK ' . wp_json_encode( $what ) ); }, 10, 4 );
add_filter( 'pre_wp_mail', '__return_true' );
add_action( 'init', function () { if ( isset( $_GET['dump'] ) ) { wp_send_json( array( 'files' => $_FILES, 'left' => array_map( 'file_exists', array_filter( (array) ( $_FILES['deep']['tmp_name']['a'] ?? array() ), 'is_string' ) ) ) ); } } );
P
docker run -d --rm --name "web$PHP" --network host -v "$W:$W" -v /run/clamav:/run/clamav -u "$(id -u):$(id -g)" -w "$W/site" "wp-php:$PHP" php -d upload_max_filesize=64M -d post_max_size=70M -d memory_limit=512M -S 127.0.0.1:8088 > /dev/null
for _ in $(seq 40); do curl -s -o /dev/null $SITE/ && break; sleep 0.5; done
PASS=$(wp user application-password create admin test --porcelain); cd "$W" || exit 1
printf %s "$EICAR" > bad.txt; echo "a clean text" > good.txt
(printf 'GIF89a\001\000\001\000\200\000\000\000\000\000\377\377\377!\371\004\001\000\000\000\000,\000\000\000\000\001\000\001\000\000\002\002D\001\000;') > good.gif
base64 /dev/urandom | head -c 30000000 > big.txt
media() { curl -s -u "admin:$PASS" -F "file=@$1" "$SITE/?rest_route=/wp/v2/media${2:-}"; }
health() { wp eval 'echo wp_json_encode( ArabyHost\ClamdUploadCheck\site_health(), JSON_UNESCAPED_SLASHES );'; }

echo "== clamd is off"
clamd_off
has "$(health)" '"status":"critical"' "Site Health says that clamd does not answer"
has "$(health)" 'no file is accepted' "and what that means"
has "$(media good.txt)" 'could not be checked for viruses' "a file is refused while nobody can check it"
echo "== clamd is on"
clamd_on
has "$(health)" '"status":"good"' "Site Health is good"; health; echo; wp eval 'echo "VERSION says: ", ArabyHost\ClamdUploadCheck\command( "VERSION" ), "\n";'
has "$(media good.txt)" '"source_url"' "a clean text is accepted"
has "$(media good.gif)" '"source_url"' "a clean picture is accepted"
has "$(media bad.txt)" 'the virus scanner found something in it' "an infected file is refused, REST with a form"
has "$(curl -s -u "admin:$PASS" -H 'Content-Disposition: attachment; filename="raw.txt"' -H 'Content-Type: text/plain' --data-binary @bad.txt "$SITE/?rest_route=/wp/v2/media")" 'the virus scanner found something in it' "an infected file is refused, REST with a raw body"
has "$(curl -s -u "admin:$PASS" -H 'Content-Disposition: attachment; filename="raw.txt"' -H 'Content-Type: text/plain' --data-binary @good.txt "$SITE/?rest_route=/wp/v2/media")" '"source_url"' "a clean raw body is accepted"
xml() { printf '<?xml version="1.0"?><methodCall><methodName>wp.uploadFile</methodName><params><param><value><int>1</int></value></param><param><value>admin</value></param><param><value>admin</value></param><param><value><struct><member><name>name</name><value>x.txt</value></member><member><name>type</name><value>text/plain</value></member><member><name>bits</name><value><base64>%s</base64></value></member></struct></value></param></params></methodCall>' "$(base64 -w0 "$1")" | curl -s --data-binary @- -H 'Content-Type: text/xml' $SITE/xmlrpc.php; }
has "$(xml bad.txt)" 'the virus scanner found something in it' "an infected file is refused, XML-RPC"
has "$(xml good.txt)" '<name>url</name>' "a clean one is accepted, XML-RPC"
echo "== a contact form"
FORM=$(wp eval '$f = WPCF7_ContactForm::get_template(); $f->set_title( "T" ); $f->set_properties( array( "form" => "[email* your-email] [file cv filetypes:txt] [submit]" ) ); echo $f->save();' | tail -1)
form() { curl -s -F "_wpcf7=$FORM" -F "_wpcf7_unit_tag=wpcf7-f$FORM-o1" -F "_wpcf7_version=6" -F "_wpcf7_locale=en_US" -F "_wpcf7_container_post=0" -F your-email=a@example.com -F "cv=@$1" "$SITE/?rest_route=/contact-form-7/v1/contact-forms/$FORM/feedback"; }
has "$(form good.txt)" '"status":"mail_sent"' "Contact Form 7 sends a clean attachment"
has "$(form bad.txt)" '"status":"validation_failed"' "Contact Form 7 refuses an infected one"
form bad.txt | cut -c1-500; echo
echo "== fields inside fields"
D=$(curl -s -F 'deep[a][one]=@good.txt' -F 'deep[a][two]=@bad.txt' -F 'plain=@good.txt' -F 'list[]=@bad.txt' -F 'list[]=@good.txt' -F 'empty=@/dev/null;filename=' "$SITE/?dump=1"); echo "$D" | cut -c1-900
has "$D" '"error":{"a":{"one":0,"two":8}}' "only the infected one of a nested form is taken away"
has "$D" '"error":[8,0]' "and of a list"
has "$D" '"left":{"one":true,"two":false}' "and it is gone from the disk"
echo "== a file longer than clamd takes"
has "$(media big.txt)" 'could not be checked for viruses' "it is refused"
wp config set CLAMD_WHEN_UNSURE allow --quiet
has "$(media big.txt)" '"source_url"' "it is accepted when wp-config.php says so"
has "$(media bad.txt)" 'the virus scanner found something in it' "an infected one still is not"
clamd_off; has "$(media good.txt)" '"source_url"' "clamd is off: accepted"; has "$(health)" 'accepted without a check' "and Site Health says so"; clamd_on
echo "== other languages, names and a network address"
mkdir -p "$W/site/wp-content/languages"; for l in ar fr_FR; do echo '<?php return array( "messages" => array() );' > "$W/site/wp-content/languages/$l.l10n.php"; done # enough for WordPress to offer the language
wp option update WPLANG ar --quiet
has "$(wp eval 'echo ArabyHost\ClamdUploadCheck\sentence( "infected" );')" 'وجد فاحص الفيروسات' "Arabic"
wp option update WPLANG fr_FR --quiet; has "$(wp eval 'echo ArabyHost\ClamdUploadCheck\sentence( "unsure" );')" 'Réessayez plus tard' "French"; wp option update WPLANG "" --quiet
printf %s "$EICAR" > "$(printf 'x\nFAKE LINE.txt')"; media "$(printf 'x\nFAKE LINE.txt')" > /dev/null
python3 -c "
import socket,threading
s=socket.create_server(('127.0.0.1',3310))
def pipe(a,b):
    while True:
        d=a.recv(65536)
        if not d: break
        b.sendall(d)
    b.shutdown(1)
while True:
    c,_=s.accept(); u=socket.socket(socket.AF_UNIX); u.connect('/run/clamav/clamd.ctl')
    threading.Thread(target=pipe,args=(c,u),daemon=True).start(); threading.Thread(target=pipe,args=(u,c),daemon=True).start()" & TCP=$!
sleep 1; wp config set CLAMD_ADDRESS tcp://127.0.0.1:3310 --quiet
has "$(media bad.txt)" 'the virus scanner found something in it' "clamd behind an address"
has "$(health)" 'tcp://127.0.0.1:3310' "Site Health names the address"; kill $TCP
wp config delete CLAMD_ADDRESS --quiet
echo "== as an ordinary plugin"
mkdir "$W/site/wp-content/plugins/clamd-upload-check"; mv "$W/site/wp-content/mu-plugins/clamd-upload-check.php" "$W/site/wp-content/plugins/clamd-upload-check/"
wp plugin activate clamd-upload-check --quiet; has "$(media bad.txt)" 'the virus scanner found something in it' "it refuses there too"; has "$(form bad.txt)" '"status":"validation_failed"' "and in the form"
echo "== the log"
LOG=$(cat "$W/debug.log"); hasnot "$(grep -v 'ClamAV Upload Check\|HOOK' "$W/debug.log")" 'PHP ' "no notice of PHP in any of it"
has "$LOG" 'ClamAV Upload Check: infected "bad.txt": Test.Eicar.UNOFFICIAL' "what was refused is written down"
hasnot "$(cut -d']' -f2- "$W/debug.log" | grep '^FAKE')" FAKE "a name cannot forge a line"; has "$LOG" 'HOOK ["bad.txt",true,"Test.Eicar.UNOFFICIAL",false]' "other plugins are told"
sort "$W/debug.log" | cut -d']' -f2- | sort | uniq -c | sort -rn | head -12
docker stop "web$PHP" > /dev/null
[ $FAILED = 0 ] && echo "ALL GOOD on PHP $PHP" || { echo "SOMETHING FAILED on PHP $PHP"; exit 1; }
