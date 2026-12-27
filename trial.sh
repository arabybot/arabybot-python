#!/bin/bash
# Builds a component, runs its tests, then installs it in an app on a real local Convex backend.
ROOT=$PWD; mkdir -p report; : > report/sum.txt; export CONVEX_DISABLE_TELEMETRY=1 CI=1
say() { echo "$*" | tee -a $ROOT/report/sum.txt; }
run() { n=$1; shift; "$@" > $ROOT/report/$P-$n.txt 2>&1 && say "$P $n ok" || { say "$P $n FAILED"; tail -${LINES_MAX:-45} $ROOT/report/$P-$n.txt >> $ROOT/report/sum.txt; return 1; }; }
for P in $(ls -d ah ab 2>/dev/null); do
  cd $ROOT/$P
  run install npm install --no-audit --no-fund
  run init npx convex init
  run codegen npx convex codegen --component-dir ./src/component
  run build npm run build
  run push npx convex dev --once --typecheck-components
  run typecheck npm run typecheck
  run test npm test
  mkdir -p $ROOT/report/$P-src; cp -r src/component/_generated $ROOT/report/$P-src/component_generated; cp -r example/convex/_generated $ROOT/report/$P-src/example_generated
  (npx convex dev > $ROOT/report/$P-dev.txt 2>&1 &) ; sleep 25
  bash e2e.sh > $ROOT/report/$P-e2e.txt 2>&1; tail -60 $ROOT/report/$P-e2e.txt >> $ROOT/report/sum.txt
  pkill -f "convex dev"; sleep 3
  npx convex data > $ROOT/report/$P-data.txt 2>&1
  run pack npm pack --pack-destination $ROOT/report; grep -E "kB|total files" $ROOT/report/$P-pack.txt >> $ROOT/report/sum.txt
  npm audit --omit=dev 2>&1 | tail -3 >> $ROOT/report/sum.txt
done
