#!/bin/bash
mkdir -p report; R=$PWD/report; exec > >(tee $R/sum.txt) 2>&1; cd pkg
npm ci --ignore-scripts > /dev/null 2>&1; npx playwright-core install --with-deps chromium-headless-shell > $R/pw.log 2>&1
export CHROME=$(find ~/.cache/ms-playwright -name 'chrome-headless-shell' -type f | head -1) SHOTS=$R
bash build.sh > /dev/null
for v in "4.1.0.4 8.3" "4.0.2.3 8.1" "3.0.5.1 8.3" "3.0.3.9 7.4"; do echo "== $v"; timeout 420 bash test/store.sh $v 2>&1 | tail -30; done
echo done
