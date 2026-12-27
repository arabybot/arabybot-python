#!/bin/bash
mkdir -p report; R=$PWD/report; exec > >(tee $R/sum.txt) 2>&1; cd pkg
run() { local n=$1; shift; if "$@" > $R/$n.log 2>&1; then echo "OK   $n  $(tail -1 $R/$n.log | cut -c1-120)"; else echo "FAIL $n"; tail -15 $R/$n.log; fi; }
for v in 18 20 22 24; do run node$v env LIVE=1 npx -y node@$v --test test/guard.test.mjs; done
for v in 7.4 8.1 8.5; do run php$v docker run --rm -e LIVE=1 -v $PWD:/w -w /w php:$v-cli php test/guard.php; done
run phpserver bash test/php-server.sh
npm ci --ignore-scripts > /dev/null 2>&1; npx playwright-core install --with-deps chromium-headless-shell > $R/pw.log 2>&1
export CHROME=$(find ~/.cache/ms-playwright -name 'chrome-headless-shell' -type f | head -1); run browser npm run test:browser
run worker bash test/worker.sh
mkdir -p $R/shots; run cap bash test/cap.sh $R/shots; cat $R/cap.log
echo done
