#!/bin/bash
# adds every item from the live addresses to new projects, as a visitor would
set -u; OUT=$PWD/out; mkdir -p "$OUT"; W=$(mktemp -d); cd "$W" || exit 1
say() { echo "$1" | tee -a "$OUT/live.txt"; }
timeout 400 npx --yes shadcn@latest init -t vite -n p -b radix -p nova -y > "$OUT/init.log" 2>&1 < /dev/null || { say "init failed"; exit 0; }
cd p || exit 0
for h in arabybot.com arabyhost.com; do
  curl -s -o reg.json -w "$h index %{http_code} %{content_type}\n" "https://$h/ui/r/registry.json" | tee -a "$OUT/live.txt"
  n=${h%.com}; timeout 100 npx --yes shadcn@latest registry add "@$n=https://$h/ui/r/{name}.json" >> "$OUT/add.log" 2>&1 < /dev/null && say "$n: namespace added" || say "$n: namespace FAILED"
  for i in $(node -p "require('./reg.json').items.map(i=>i.name).join(' ')"); do timeout 200 npx --yes shadcn@latest add "@$n/$i" -y -o >> "$OUT/add.log" 2>&1 < /dev/null && say "$n/$i ok" || say "$n/$i FAILED"; done
done
rm reg.json; C=.; [ -f tsconfig.app.json ] && C=tsconfig.app.json
npx tsc --noEmit -p $C > "$OUT/tsc.txt" 2>&1 && say "types ok" || say "types FAILED"
npm run build > "$OUT/build.txt" 2>&1 && say "build ok" || say "build FAILED"
