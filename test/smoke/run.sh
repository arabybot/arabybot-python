#!/bin/bash
# run.sh <address>: the whole visit with curl, against a running app
set -eu
jar=$(mktemp)
ask() { curl -s -b "$jar" -c "$jar" -H 'Content-Type: application/json' -w ' %{http_code}\n' "$@"; }
for i in $(seq 30); do curl -s -o /dev/null "$1/phone" && break; sleep 1; done
{
  ask "$1/account"
  ask -d '{"phone":"٠١٠٠١٢٣٤٥٦٧"}' "$1/phone/send"
  ask -d '{"code":"111111"}' "$1/phone/verify"
  ask -d '{"code":"482913"}' "$1/phone/verify"
  ask "$1/account"
} | tee /tmp/visit.txt
diff /tmp/visit.txt - <<'EXPECTED'
{"error":"phone_not_verified"} 401
{"sent":true,"phone":"201001234567","expiresIn":300} 200
{"error":"wrong_code","attemptsLeft":2} 422
{"verified":true,"phone":"201001234567"} 200
hello 201001234567 200
EXPECTED
echo "the whole visit works"
