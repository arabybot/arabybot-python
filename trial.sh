#!/bin/bash
# Runs each component's own workflow, step by step, as GitHub will in its repository; then packs it.
ROOT=$PWD; mkdir -p report; : > report/sum.txt
for P in ab ah; do
  cd $ROOT/$P; rm -rf .git; git init -q -b main; git add -A; git -c user.name=t -c user.email=t@example.com commit -q -m t
  python3 $ROOT/flow.py .github/workflows/tests.yml $ROOT/report/$P-flow.txt | sed "s/^/$P /" | tee -a $ROOT/report/sum.txt
  cp answers.txt $ROOT/report/$P-answers.txt 2>/dev/null
  pkill -f "convex dev"; sleep 2
  npm pack --pack-destination $ROOT/report 2>&1 | grep -E "kB|total files" | sed "s/^/$P /" >> $ROOT/report/sum.txt
  tar tzf $ROOT/report/$(node -p "p=require('./package.json');p.name+'-'+p.version").tgz | grep -vE "\.map$" > $ROOT/report/$P-files.txt
done
