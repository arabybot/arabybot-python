#!/bin/bash
# The PHP file behind a real web server: a form post is redirected, a JSON request gets JSON, a GET is refused.
set -eu
cd "$(dirname "$0")"; W=$(mktemp -d); trap 'kill $P 2>/dev/null; rm -rf "$W"' EXIT
cat > "$W/whatsapp.php" <<P
<?php require '$PWD/../php/whatsapp-link-guard.php';
whatsapp_link_guard(['service' => 'turnstile', 'secret' => '1x0000000000000000000000000000000AA', 'phone' => '201001234567', 'text' => 'Hello']);
P
${PHP:-php} -S 127.0.0.1:8787 -t "$W" > /dev/null 2>&1 & P=$!; sleep 1
U=http://127.0.0.1:8787/whatsapp.php; T=XXXX.DUMMY.TOKEN.XXXX
is() { [ "$2" = "$3" ] && echo "ok: $1" || { echo "FAILED: $1: got $2"; exit 1; }; }
is "form" "$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -d "cf-turnstile-response=$T" $U)" "303 https://wa.me/201001234567?text=Hello"
is "JSON" "$(curl -s -H 'content-type: application/json' -H 'accept: application/json' -d "{\"token\":\"$T\"}" $U)" '{"number":"+201001234567","url":"https://wa.me/201001234567?text=Hello"}'
is "GET" "$(curl -s -o /dev/null -w '%{http_code}' $U)" 405
is "no token" "$(curl -s -w ' %{http_code}' -H 'accept: application/json' -d x=1 $U)" '{"error":"missing-token"} 400'
