O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq libxml2-utils jing fonts-hosny-amiri imagemagick > /dev/null 2>&1
( curl -sL -o tei_all.rng -w '%{http_code} %{size_download} rng\n' https://www.tei-c.org/release/xml/tei/custom/schema/relaxng/tei_all.rng; head -c 700 tei_all.rng | grep -i 'version\|edition'
for f in sayings date bad; do echo "== $f"; jing -c /dev/null $f.xml > /dev/null 2>&1; jing tei_all.rng $f.xml; echo "jing $?"; xmllint --noout --relaxng tei_all.rng $f.xml 2>&1 | tail -3; done
curl -sL -o CETEI.js -w '%{http_code} %{size_download} cetei\n' https://github.com/TEIC/CETEIcean/releases/download/v1.9.5/CETEI.js; head -c 300 CETEI.js; echo
convert src.jpg -crop 1010x1380+90+300 +repage -resize 900x -quality 84 page.jpg; identify page.jpg; ls -l page.jpg CETEI.js ) > $O/sum.txt 2>&1
npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1
python3 -m http.server 8080 > /dev/null 2>&1 & sleep 3; cd "$(dirname "$0")" 2>/dev/null; for i in 1 2 3 4 5 6; do node shot.mjs >> $O/sum.txt 2>&1 && break; sleep 15; done; cp page.jpg CETEI.js $O/s/; true
