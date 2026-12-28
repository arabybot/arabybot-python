O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"; npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1
( nohup python3 -m http.server 8080 > /dev/null 2>&1 < /dev/null & ); sleep 3; node shot.mjs > $O/sum.txt 2>&1; true
