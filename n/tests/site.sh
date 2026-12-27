#!/bin/bash
# bash tests/site.sh <folder of webtrees 2.2, without data/config.ini.php>
# Puts the module in a real webtrees with SQLite, imports a family and reads the pages a visitor and the owner get.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd); site=$(cd "$1" && pwd); php=${PHP:-php}; port=${PORT:-8127}; base=http://127.0.0.1:$port
work=$(mktemp -d); server=0; trap 'kill $server 2>/dev/null || true; rm -rf "$work"' EXIT
mkdir -p "$site/modules_v4/webtrees-nasab"
cp -r "$here/module.php" "$here/src" "$here/resources" "$site/modules_v4/webtrees-nasab/"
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
hasnt 'visitor: the son is alive, his name stays hidden' 'data-nasab="'
page visitor /tree/family/individual/I2 > "$work/page.html"
has   'visitor: a father and his father, both dead' 'data-nasab="محمود بن حسن السلحدار"'

page owner / > /dev/null
csrf=$(page owner /login/family | grep -oE 'name="_csrf" value="[^"]+"' | head -1 | cut -d'"' -f4)
curl -sS -o /dev/null -b "$work/owner" -c "$work/owner" -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36' "$base/index.php?route=%2Flogin%2Ffamily" --data-urlencode "_csrf=$csrf" -d username=owner -d password=a-long-test-password
page owner /tree/family/individual/I1 > "$work/page.html"
has 'owner: a daughter, her father and grandfather' 'data-nasab="زينب بنت محمود بن حسن السلحدار"'
page owner /tree/family/individual/I4 > "$work/page.html"
hasnt 'an adopted child gets no lineage from the family' 'data-nasab="'
page owner /tree/family/individual/I5 > "$work/page.html"
has 'names in Latin letters' 'data-nasab="Omar bin Ali Haddad"'

page owner /module/_webtrees-nasab_/Admin > "$work/page.html"
has 'settings page' 'ould / mint'
csrf=$(grep -oE 'name="_csrf" value="[^"]+"' "$work/page.html" | head -1 | cut -d'"' -f4)
curl -sS -o /dev/null -b "$work/owner" -c "$work/owner" -A 'Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0.0.0 Safari/537.36' "$base/index.php?route=%2Fmodule%2F_webtrees-nasab_%2FAdmin" --data-urlencode "_csrf=$csrf" -d fathers=1 -d spelling=ben
page owner /tree/family/individual/I1 > "$work/page.html"
has 'one father, no family name' 'data-nasab="زينب بنت محمود"'
page owner /tree/family/individual/I5 > "$work/page.html"
has 'the other spelling' 'data-nasab="Omar ben Ali"'
if grep -iE 'PHP (Fatal|Warning|Notice|Deprecated)' "$work/server.log"; then wrong=1; fi
exit $wrong
