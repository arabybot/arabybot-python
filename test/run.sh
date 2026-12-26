#!/bin/bash
# Asks a real Caddy that was built with the module: CADDY=./caddy test/run.sh
set -u
cd "$(dirname "$0")"
export META_APP_SECRET=0123456789abcdef0123456789abcdef META_VERIFY_TOKEN=a-token-you-choose
"$CADDY" run --config Caddyfile > /tmp/caddy.log 2>&1 &
trap 'kill $!' EXIT
for _ in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:8001/ && break; sleep 0.2; done

failed=0
expect() { # what, wanted, got
	if [ "$2" = "$3" ]; then echo "ok    $1: $3"; else echo "FAIL  $1: wanted '$2', got '$3'"; failed=1; fi
}
url=http://127.0.0.1:8000/webhook/whatsapp
body='{"object":"whatsapp_business_account","entry":[{"id":"1","text":"مرحبا"}]}'
signature="sha256=$(printf %s "$body" | openssl dgst -sha256 -hmac "$META_APP_SECRET" -r | cut -d' ' -f1)"
send() { curl -s -w ' [%{http_code}]' -H 'Content-Type: application/json' --data-binary "$1" "${@:2}"; }

expect "signed" "the application got it, verified: meta [200]" "$(send "$body" -H "X-Hub-Signature-256: $signature" $url)"
expect "no signature" " [401]" "$(send "$body" $url)"
expect "a slash at the end" " [401]" "$(send "$body" $url/)"
expect "changed body" " [401]" "$(send "$body " -H "X-Hub-Signature-256: $signature" $url)"
expect "a made-up mark" " [401]" "$(send "$body" -H "X-Webhook-Verified: meta" $url)"
expect "4 MB" " [413]" "$(head -c 4000000 /dev/zero | curl -s -w ' [%{http_code}]' --data-binary @- $url)"
expect "confirmation" "1158201444 [200]" "$(curl -s -w ' [%{http_code}]' "$url?hub.mode=subscribe&hub.verify_token=$META_VERIFY_TOKEN&hub.challenge=1158201444")"
expect "wrong token" " [403]" "$(curl -s -w ' [%{http_code}]' "$url?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1158201444")"
grep -o '"logger":"http.handlers.webhook_verify".*' /tmp/caddy.log | head -3

# Without the key Caddy must not start.
if META_APP_SECRET='' "$CADDY" validate --config Caddyfile > /tmp/validate.log 2>&1; then
	echo "FAIL  started without a key"; failed=1
else
	echo "ok    no key: $(tail -1 /tmp/validate.log)"
fi
exit $failed
