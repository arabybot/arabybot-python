O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq fonts-hosny-amiri imagemagick > /dev/null 2>&1
curl -sL -o CETEI.js https://github.com/TEIC/CETEIcean/releases/download/v1.9.5/CETEI.js; curl -sL -o $O/s/LICENSE https://raw.githubusercontent.com/TEIC/CETEIcean/master/LICENSE; curl -sL -o $O/s/LICENSE-main https://raw.githubusercontent.com/TEIC/CETEIcean/main/LICENSE
convert src.jpg -crop 1010x1180+90+390 +repage -resize 900x -quality 82 page.jpg
npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1
( nohup python3 -m http.server 8080 > /dev/null 2>&1 < /dev/null & ); sleep 3; node shot.mjs > $O/sum.txt 2>&1; ls -l page.jpg CETEI.js >> $O/sum.txt; head -3 $O/s/LICENSE $O/s/LICENSE-main >> $O/sum.txt; cp page.jpg CETEI.js index.html style.css sayings.xml $O/s/; true
