O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"; export W=$HOME/edition; mkdir -p $W/.vscode; cp bad.xml $W/sayings.xml
echo '{"editor.unicodeHighlight.ambiguousCharacters": false, "editor.minimap.enabled": false, "chat.disableAIFeatures": true, "editor.wordWrap": "on", "workbench.startupEditor": "none"}' > $W/.vscode/settings.json
( sudo apt-get update -qq; sudo apt-get install -y -qq libxml2-utils jing imagemagick fonts-noto-core; pip install --break-system-packages fonttools brotli ) > /dev/null 2>&1
( curl -sL -o tei_all.rng https://www.tei-c.org/release/xml/tei/custom/schema/relaxng/tei_all.rng
for f in min sayings date bad; do echo "== $f"; jing tei_all.rng $f.xml | cut -c1-200; xmllint --noout --relaxng tei_all.rng $f.xml 2>&1 | tail -3; done
curl -sL -o CETEI.js https://github.com/TEIC/CETEIcean/releases/download/v1.9.5/CETEI.js; curl -sL -o CETEI-LICENSE.txt https://raw.githubusercontent.com/TEIC/CETEIcean/v1.9.5/LICENSE.md; head -5 CETEI-LICENSE.txt
convert src.jpg -crop 1010x1180+90+390 +repage -resize 900x -quality 82 page.jpg
curl -sL -o a.zip https://github.com/aliftype/amiri/releases/download/1.003/Amiri-1.003.zip -w '%{http_code} %{size_download} amiri\n'; mkdir am; cd am; unzip -q ../a.zip; ls *; cd ..
F=$(find am -name 'Amiri-Regular.ttf'); fc-scan -f '%{fontversion} %{copyright}\n' $F; pyftsubset $F --unicodes='U+0020-007E,U+00A0,U+00AB,U+00BB,U+0600-06FF,U+0750-077F,U+200B-200F,U+2010-2026' --layout-features='*' --flavor=woff2 --output-file=amiri.woff2; ls -l amiri.woff2 page.jpg CETEI.js; cp $(find am -name 'OFL.txt') amiri-OFL.txt; head -3 amiri-OFL.txt ) > $O/sum.txt 2>&1
curl -sL -o code.tgz 'https://update.code.visualstudio.com/latest/server-linux-x64-web/stable'; mkdir vs; tar xzf code.tgz -C vs --strip-components=1; vs/bin/code-server --accept-server-license-terms --install-extension raffazizzi.sxml > /dev/null 2>&1
npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1
( nohup vs/bin/code-server --accept-server-license-terms --without-connection-token --host 127.0.0.1 --port 8001 > srv.log 2>&1 < /dev/null & ); ( nohup python3 -m http.server 8080 > /dev/null 2>&1 < /dev/null & ); sleep 6
node shot.mjs >> $O/sum.txt 2>&1; node ed.mjs >> $O/sum.txt 2>&1; cp page.jpg CETEI.js CETEI-LICENSE.txt amiri.woff2 amiri-OFL.txt $O/s/; true
