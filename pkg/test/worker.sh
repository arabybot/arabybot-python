#!/bin/bash
# The example Worker in workerd, installed from the packed file as a user would.
set -eu
cd "$(dirname "$0")/.."; W=$(mktemp -d); npm pack --silent --pack-destination "$W" > /dev/null; cp examples/worker/* "$W"; cd "$W"
npm init -y > /dev/null; npm install --silent --no-fund --no-audit ./whatsapp-link-guard-*.tgz wrangler@4
npx wrangler dev --port 8788 > dev.log 2>&1 & P=$!; trap 'kill $P 2>/dev/null || true' EXIT
for i in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:8788/ && break; sleep 1; done
is() { [ "$2" = "$3" ] && echo "ok: $1" || { echo "FAILED: $1: got $2"; tail -20 dev.log; exit 1; }; }
U=http://127.0.0.1:8788/whatsapp; T=XXXX.DUMMY.TOKEN.XXXX
is "form" "$(curl -s -o /dev/null -w '%{http_code}' -d "cf-turnstile-response=$T" $U)" 303
is "JSON" "$(curl -s -H 'content-type: application/json' -H 'accept: application/json' -d "{\"token\":\"$T\"}" $U | cut -c1-25)" '{"number":"+201001234567"'
is "no token" "$(curl -s -o /dev/null -w '%{http_code}' -d x=1 $U)" 400
is "elsewhere" "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8788/)" 404
