#!/bin/bash
# Builds both plugins, puts them in real Strapi apps and drives the admin panel in a browser.
ROOT=$PWD; mkdir -p report; : > report/sum.txt
say() { echo "$*" | tee -a $ROOT/report/sum.txt; }
export STRAPI_TELEMETRY_DISABLED=true STRAPI_DISABLE_UPDATE_NOTIFICATION=true CI=true NODE_OPTIONS=--max-old-space-size=6144
for p in ab ah; do
  cd $ROOT/$p; npm install --no-audit --no-fund > $ROOT/report/$p-install.txt 2>&1 || say "$p install failed"
  npm run build > $ROOT/report/$p-build.txt 2>&1 && say "$p build ok" || { say "$p BUILD FAILED"; tail -30 $ROOT/report/$p-build.txt >> $ROOT/report/sum.txt; }
  npm run verify > $ROOT/report/$p-verify.txt 2>&1 && say "$p verify ok" || { say "$p VERIFY FAILED"; tail -20 $ROOT/report/$p-verify.txt >> $ROOT/report/sum.txt; }
  npm test > $ROOT/report/$p-test.txt 2>&1 && say "$p tests ok" || { say "$p TESTS FAILED"; grep -vE "^ok|^    duration" $ROOT/report/$p-test.txt | head -60 >> $ROOT/report/sum.txt; }
  npm pack --pack-destination $ROOT > $ROOT/report/$p-pack.txt 2>&1; cat $ROOT/report/$p-pack.txt | grep -E "kB|total files|\.tgz" >> $ROOT/report/sum.txt
done
cd $ROOT; mkdir -p pw; cd pw; npm init -y > /dev/null; npm install --no-audit --no-fund playwright-core > /dev/null 2>&1; cp $ROOT/look.mjs .
for V in ${VERSIONS}; do
  cd $ROOT; rm -rf app; mkdir -p report/$V
  npx --yes create-strapi@$V app --no-run --skip-cloud --use-npm --install --no-git-init --javascript --non-interactive --dbclient sqlite < /dev/null > report/$V/create.txt 2>&1 || npx --yes create-strapi-app@$V app --no-run --skip-cloud --use-npm --install --no-git-init --js --skip-db --no-example < /dev/null >> report/$V/create.txt 2>&1
  [ -d app/node_modules/@strapi ] || { say "$V: no app"; tail -20 report/$V/create.txt >> report/sum.txt; continue; }
  cd app; cp -r $ROOT/files/. ./; rm -f src/admin/app.example.js src/admin/app.example.tsx src/admin/vite.config.example.js
  T="$ROOT/strapi-plugin-whatsapp-link-1.0.0.tgz"; case $V in 5.0.*) ;; *) T="$T $ROOT/strapi-plugin-domain-expiry-1.0.0.tgz";; esac
  npm install --no-audit --no-fund $T > $ROOT/report/$V/plugins.txt 2>&1 || { say "$V: plugins did not install"; tail -30 $ROOT/report/$V/plugins.txt >> $ROOT/report/sum.txt; }
  say "$V: design system copies: $(find node_modules -path '*@strapi/design-system/package.json' | wc -l), react-intl copies: $(find node_modules -path '*/react-intl/package.json' | wc -l)"
  npm run build > $ROOT/report/$V/build.txt 2>&1 && say "$V: admin build ok" || { say "$V: ADMIN BUILD FAILED"; tail -40 $ROOT/report/$V/build.txt >> $ROOT/report/sum.txt; continue; }
  npx strapi admin:create-user --firstname=Mona --lastname=Test --email=mona@example.com --password=Trial-only-12345 > $ROOT/report/$V/user.txt 2>&1 || tail -5 $ROOT/report/$V/user.txt >> $ROOT/report/sum.txt
  (npx strapi develop > $ROOT/report/$V/server.txt 2>&1 &)
  for i in $(seq 90); do curl -sf -o /dev/null http://127.0.0.1:1337/admin && break; sleep 2; done
  OUT=$ROOT/report/$V VERSION=$V timeout 420 node $ROOT/pw/look.mjs 2>&1 | tee -a $ROOT/report/sum.txt
  grep -iE "error|warn" $ROOT/report/$V/server.txt | sort | uniq -c | head -12 >> $ROOT/report/sum.txt
  cp src/api/card/content-types/card/schema.json $ROOT/report/$V/schema-after.json 2>/dev/null
  pkill -f "strapi develop"; pkill -f strapi; sleep 2
done
for p in ab ah; do (cd $ROOT/$p; node -e "const f=JSON.parse(require('child_process').execSync('npm pack --json --ignore-scripts',{stdio:['ignore','pipe','ignore']}))[0].files.map(x=>x.path); console.log('$p files', f.length, f.filter(p=>!p.startsWith('dist/')).join(' '))" >> $ROOT/report/sum.txt); done
cd $ROOT/ab && npm audit --omit=dev 2>&1 | tail -4 >> $ROOT/report/sum.txt
