#!/bin/bash
mkdir -p report; R=$PWD/report; exec > >(tee $R/sum.txt) 2>&1; cd pkg
npm install --ignore-scripts > /dev/null 2>&1; npx playwright-core install --with-deps chromium-headless-shell > $R/pw.log 2>&1; sudo apt-get install -y -q fonts-noto-core > /dev/null 2>&1
export CHROME=$(find ~/.cache/ms-playwright -name 'chrome-headless-shell' -type f | head -1) SHOTS=$R
bash build.sh > /dev/null; php test/unit.php
while read v; do echo "== $v"; timeout 1000 bash test/store.sh $v 2>&1 | tail -60; done < ../versions
for p in 7.2 7.4 8.1 8.5; do docker pull -q php:$p-cli > /dev/null; find arabybotwhatsapp -name "*.php" -print0 | xargs -0 docker run --rm -v "$PWD":/w -w /w php:$p-cli sh -c 'for f in "$@"; do php -l $f; done' x | grep -v "^No syntax" | sed "s/^/php $p: /"; echo "php $p: $(docker run --rm -v "$PWD":/w -w /w php:$p-cli php test/unit.php 2>&1 | tail -2)"; done
echo done
