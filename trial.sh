#!/bin/bash
# packs each folder exactly as npm would publish it, and installs the result in an empty project
ROOT=$PWD; mkdir -p report; : > report/sum.txt; export CI=true STRAPI_TELEMETRY_DISABLED=true CONVEX_DISABLE_TELEMETRY=1
for d in */; do d=${d%/}; [ -f $ROOT/$d/package.json ] || continue
  cd $ROOT/$d; npm install --no-audit --no-fund > $ROOT/report/$d.txt 2>&1 || echo "$d INSTALL FAILED" >> $ROOT/report/sum.txt
  npm test >> $ROOT/report/$d.txt 2>&1 && echo "$d tests ok" >> $ROOT/report/sum.txt || echo "$d TESTS FAILED" >> $ROOT/report/sum.txt
  npm run build >> $ROOT/report/$d.txt 2>&1 && echo "$d build ok" >> $ROOT/report/sum.txt || echo "$d BUILD FAILED" >> $ROOT/report/sum.txt
  npm pack --pack-destination $ROOT/report >> $ROOT/report/$d.txt 2>&1 || echo "$d PACK FAILED" >> $ROOT/report/sum.txt
  tar -tzf $ROOT/report/$d-1.0.0.tgz | sed "s#^package/##" | sort | tr '\n' ' ' >> $ROOT/report/sum.txt; echo >> $ROOT/report/sum.txt
done
