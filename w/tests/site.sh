#!/bin/bash
# bash tests/site.sh <folder of webtrees 2.2, without data/config.ini.php>
# Puts the module in a real webtrees with SQLite, imports a family and reads the pages a visitor and the owner get.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); site=$(cd "$1" && pwd); php=${PHP:-php}; port=${PORT:-8127}; base=http://127.0.0.1:$port
work=$(mktemp -d); server=0; trap 'kill $server 2>/dev/null || true; rm -rf "$work"' EXIT
mkdir -p "$site/modules_v4/webtrees-whatsapp"
cp -r "$here/module.php" "$here/src" "$here/resources" "$site/modules_v4/webtrees-whatsapp/"
cd "$site"
rm -f data/webtrees.sqlite; : > data/webtrees.sqlite
$php index.php config-ini --dbtype=sqlite --dbname=webtrees --tblpfx=wt_ --base-url="$base" > /dev/null
$php -S 127.0.0.1:$port -t . index.php > "$work/server.log" 2>&1 & server=$!
page() { curl -sS -L --max-time 30 -b "$work/$1" -c "$work/$1" -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36' -G "$base/index.php" --data-urlencode "route=$2" "${@:3}"; }
for try in $(seq 20); do curl -s -o /dev/null "$base/" && break; sleep 0.5; done
page visitor / > /dev/null; page visitor / > /dev/null
$php index.php user --create --real-name=Owner --email=owner@example.com --password=a-long-test-password owner > /dev/null
$php index.php user-setting owner canadmin 1 > /dev/null; $php index.php user-setting owner verified 1 > /dev/null; $php index.php user-setting owner verified_by_admin 1 > /dev/null
$php index.php tree --create --title='عائلة السلحدار' family > /dev/null
$php index.php tree-import family "$here/tests/family.ged" > /dev/null

wrong=0
has()  { if grep -qF -- "$2" "$work/page.html"; then echo "ok     $1"; else echo "WRONG  $1: missing $2"; wrong=1; fi; }
hasnt() { if grep -qF -- "$2" "$work/page.html"; then echo "WRONG  $1: found $2"; wrong=1; else echo "ok     $1"; fi; }

page visitor /tree/family/individual/I1 > "$work/page.html"
has   'number with a country code' 'https://wa.me/966501234567'
hasnt 'number without one, country not set yet' 'https://wa.me/201001234567'

page owner / > /dev/null
csrf=$(page owner /login/family | grep -oE 'name="_csrf" value="[^"]+"' | head -1 | cut -d'"' -f4)
curl -sS -o /dev/null -b "$work/owner" -c "$work/owner" -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36' "$base/index.php?route=%2Flogin%2Ffamily" --data-urlencode "_csrf=$csrf" -d username=owner -d password=a-long-test-password
page owner /module/_webtrees-whatsapp_/Admin > "$work/page.html"
has 'settings page' 'Egypt +20'
csrf=$(grep -oE 'name="_csrf" value="[^"]+"' "$work/page.html" | head -1 | cut -d'"' -f4)
curl -sS -o /dev/null -b "$work/owner" -c "$work/owner" -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36' "$base/index.php?route=%2Fmodule%2F_webtrees-whatsapp_%2FAdmin" --data-urlencode "_csrf=$csrf" -d country=EG -d phones=1

page owner /tree/family/individual/I1 > "$work/page.html"
has   'country set: number written at home' 'https://wa.me/201001234567'
hasnt 'land line' 'https://wa.me/20227351234'
has   'share: name and years of a person visitors may see' 'https://wa.me/?text=%D9%85%D8%AD%D9%85%D9%88%D8%AF%20%D8%AD%D8%B3%D9%86'
page owner /tree/family/individual/I2 > "$work/page.html"
has   'share: a living person' 'This page is private'
has   'share: a living person, address only' 'https://wa.me/?text=http%3A%2F%2F127.0.0.1'
grep -oE 'https://wa\.me/\?text=[^"]+' "$work/page.html" > "$work/link"; mv "$work/link" "$work/page.html"
hasnt 'share: a living person, no name in the address' 'I2%252F'

page visitor /tree/family/individual/I1 -d x=1 > "$work/page.html"
has   'visitor after the change' 'https://wa.me/201001234567'
if grep -iE 'PHP (Fatal|Warning|Notice|Deprecated)' "$work/server.log"; then wrong=1; fi
exit $wrong
