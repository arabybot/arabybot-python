#!/bin/bash
# Builds a component, runs its tests, then installs it in an app on a real local Convex backend.
ROOT=$PWD; mkdir -p report; : > report/sum.txt; export CONVEX_DISABLE_TELEMETRY=1 CI=1
say() { echo "$*" | tee -a $ROOT/report/sum.txt; }
run() { n=$1; shift; "$@" > $ROOT/report/$P-$n.txt 2>&1 && say "$P $n ok" || { say "$P $n FAILED"; tail -${LINES_MAX:-45} $ROOT/report/$P-$n.txt >> $ROOT/report/sum.txt; return 1; }; }
for P in $(ls -d ah ab 2>/dev/null); do
  cd $ROOT/$P
  run install npm install --no-audit --no-fund || continue
  run init npx convex init
  [ $P = ab ] && npx convex env set ARABYBOT_SEND_KEY not-a-real-key > $ROOT/report/ab-env.txt 2>&1
  if [ ! -d example/convex/_generated ]; then
    # The very first run: the app's config reads its own generated names, so they start as untyped ones.
    mkdir -p example/convex/_generated
    printf 'import { anyApi, componentsGeneric } from "convex/server";\nexport const api = anyApi;\nexport const internal = anyApi;\nexport const components = componentsGeneric();\n' > example/convex/_generated/api.js
    printf 'export { queryGeneric as query, mutationGeneric as mutation, actionGeneric as action, internalMutationGeneric as internalMutation, internalActionGeneric as internalAction, internalQueryGeneric as internalQuery } from "convex/server";\n' > example/convex/_generated/server.js
  fi
  run codegen npx convex codegen --component-dir ./src/component
  run build npm run build
  run push npx convex dev --once --typecheck-components
  run typecheck npm run typecheck
  run test npm test
  mkdir -p $ROOT/report/$P-src; cp -r src/component/_generated $ROOT/report/$P-src/component_generated; cp -r example/convex/_generated $ROOT/report/$P-src/example_generated
  (npx convex dev > $ROOT/report/$P-dev.txt 2>&1 &) ; sleep 25
  bash e2e.sh > $ROOT/report/$P-e2e.txt 2>&1; tail -60 $ROOT/report/$P-e2e.txt >> $ROOT/report/sum.txt
  if [ -f $ROOT/standin.mjs ] && [ $P = ab ]; then
    node $ROOT/standin.mjs > $ROOT/report/ab-standin.txt 2>&1 &
    sed -i 's#https://app.arabybot.com/api/v1/#http://127.0.0.1:4010/api/v1/#' src/component/arabybot.ts; npm run build > /dev/null 2>&1; sleep 15
    say "--- against the stand-in"; bash e2e.sh 2>&1 | tee -a $ROOT/report/sum.txt; sleep 12; bash e2e.sh again 2>&1 | tail -20 >> $ROOT/report/sum.txt
    sed -i 's#http://127.0.0.1:4010/api/v1/#https://app.arabybot.com/api/v1/#' src/component/arabybot.ts; npm run build > /dev/null 2>&1
  fi
  pkill -f "convex dev"; sleep 3
  npx convex data > $ROOT/report/$P-data.txt 2>&1
  run pack npm pack --pack-destination $ROOT/report; grep -E "kB|total files" $ROOT/report/$P-pack.txt >> $ROOT/report/sum.txt
  npm audit --omit=dev 2>&1 | tail -3 >> $ROOT/report/sum.txt
done
