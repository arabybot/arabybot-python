#!/bin/bash
# Installs every item into fresh projects, from the addresses they will have on
# the site: the domain is pointed at this machine and served over HTTPS.
# Usage, on a throwaway machine: tests/install.sh <host> <folder for the output>
set -u
HOST=$1; HERE=$(cd "$(dirname "$0")/.." && pwd); WORK=$(mktemp -d)
mkdir -p "$2"; OUT=$(cd "$2" && pwd)
ITEMS=$(node -p "require('$HERE/registry.json').items.map((i) => 'https://$HOST/ui/r/' + i.name + '.json').join(' ')")

cd "$WORK" || exit 1
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout key.pem -out cert.pem -subj "/CN=$HOST" -addext "subjectAltName=DNS:$HOST" 2>/dev/null
echo "127.0.0.1 $HOST" | sudo tee -a /etc/hosts > /dev/null
sudo sysctl -q -w net.ipv4.ip_unprivileged_port_start=443
cat > https.mjs <<JS
import { createServer } from "node:https"
import { readFileSync } from "node:fs"
import { answer } from "$HERE/scripts/serve.mjs"
createServer({ key: readFileSync("$WORK/key.pem"), cert: readFileSync("$WORK/cert.pem") }, answer).listen(443, "127.0.0.1")
JS
export NODE_EXTRA_CA_CERTS=$WORK/cert.pem
up() { curl -sf --cacert "$WORK/cert.pem" "https://$HOST/ui/r/registry.json" > /dev/null; }
for _ in 1 2 3 4 5; do
  (cd "$HERE" && exec node "$WORK/https.mjs") >> "$OUT/server.txt" 2>&1 & SERVER=$!
  for _ in $(seq 20); do up && break 2; sleep 0.5; done
  kill $SERVER 2> /dev/null
done
trap 'kill $SERVER' EXIT
up || { echo "the registry could not be served:"; cat "$OUT/server.txt"; exit 1; }

FAILED=0
say() { echo "$1" | tee -a "$OUT/install.txt"; }
for project in vite-radix-rtl vite-base vite-aria next-radix; do
  IFS=- read -r template base rtl <<< "$project"
  cd "$WORK" || exit 1
  timeout 400 npx --yes shadcn@latest init -t "$template" -n "$project" -b "$base" -p nova ${rtl:+--rtl} -y > "$OUT/$project.log" 2>&1 < /dev/null || { say "$project: init failed"; FAILED=1; continue; }
  cd "$WORK/$project" || exit 1
  # One by one, as people do, and then a page that uses all of them.
  for item in $ITEMS; do
    timeout 200 npx --yes shadcn@latest add "$item" -y -o >> "$OUT/$project.log" 2>&1 < /dev/null || { say "$project: $item failed"; FAILED=1; }
  done
  if [ "$template" = vite ]; then PAGE=src/App.tsx; else PAGE=app/page.tsx; fi
  cp "$HERE/tests/all-items.tsx" "$PAGE"
  CONFIG=.; [ -f tsconfig.app.json ] && CONFIG=tsconfig.app.json
  if npx tsc --noEmit -p "$CONFIG" > "$OUT/$project-tsc.txt" 2>&1; then say "$project: types ok"; else say "$project: types FAILED"; FAILED=1; fi
  if npm run build > "$OUT/$project-build.txt" 2>&1; then say "$project: build ok"; else say "$project: build FAILED"; FAILED=1; fi
  # PICTURES=1 also takes a picture of the page in the plain shadcn/ui theme.
  if [ -n "${PICTURES:-}" ] && [ "$template" = vite ]; then
    npx vite preview --port 4300 > /dev/null 2>&1 & PREVIEW=$!
    (cd "$HERE" && npx playwright screenshot --wait-for-timeout 2500 --viewport-size 820,900 --full-page http://localhost:4300 "$OUT/$project.png" > /dev/null 2>&1)
    kill $PREVIEW
  fi
  if npx eslint . > "$OUT/$project-eslint.txt" 2>&1; then say "$project: eslint ok"; else say "$project: eslint has remarks"; fi
  git ls-files -o -c --exclude-standard | grep -E "components|lib/|hooks/" > "$OUT/$project-files.txt"
done

# The short address, once the namespace is known to the project.
cd "$WORK/vite-base" || exit 1
NAME=$(node -p "require('$HERE/registry.json').name")
FIRST=$(node -p "require('$HERE/registry.json').items[0].name")
npx --yes shadcn@latest registry add "@$NAME=https://$HOST/ui/r/{name}.json" > "$OUT/namespace.txt" 2>&1 < /dev/null
if npx --yes shadcn@latest add "@$NAME/$FIRST" --dry-run >> "$OUT/namespace.txt" 2>&1 < /dev/null; then say "@$NAME/$FIRST: found"; else say "@$NAME/$FIRST: FAILED"; FAILED=1; fi
exit $FAILED
