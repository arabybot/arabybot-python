set -x
O=$PWD/../out; R=$PWD
git clone -q --depth 1 https://github.com/crowdsecurity/crowdsec-docs.git full; cd full/crowdsec-docs; git log -1 --format=%h
cp $R/whatsapp.md docs/local_api/notification_plugins/; cp $R/sidebars.ts sidebars.ts; cp $R/whatsapp-v18.md versioned_docs/version-v1.8/local_api/notification_plugins/whatsapp.md; cp $R/v18.json versioned_sidebars/version-v1.8-sidebars.json; git status --short; git diff --stat
npm ci --no-audit --no-fund 2>&1 | tail -2; npm run lint 2>&1 | tail -8; npm run check-versioned-docs 2>&1 | tail -4
NODE_OPTIONS=--max-old-space-size=7000 npm run build > $O/build.log 2>&1; echo "build exit $?"; grep -iE 'whatsapp|error|success|broken' $O/build.log | head -10
f=$(find build -path '*whatsapp*' -name index.html | head -3); echo "$f"; cp $(echo "$f" | head -1) $O/whatsapp.html
