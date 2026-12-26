#!/bin/bash
# live.sh: starts Nango as its README says and connects both APIs through it. Only the public test key of ArabyHost and made-up keys are used.
O=$1; cd src || exit 1
export SERVER_PORT=3003 NANGO_PUBLIC_CONNECT_URL=http://localhost:3009 NANGO_PUBLIC_SERVER_URL=http://localhost:3003 NANGO_SESSION_SIGNING_TOKEN=$(openssl rand -base64 32) NANGO_PASSWORD_RESET_SIGNING_TOKEN=$(openssl rand -base64 32)
docker compose up -d nango-db nango-redis nango-server > $O/up.txt 2>&1
for i in $(seq 1 60); do curl -sf http://localhost:3003/health > /dev/null && break; sleep 3; done; curl -s http://localhost:3003/health
q() { docker exec nango-db psql -U nango -d nango -At -c "$1"; }
q "select table_schema||'.'||table_name||'.'||column_name from information_schema.columns where column_name ~ 'secret' order by 1" > $O/cols.txt
K=$(q "select secret from nango.api_secrets where is_default limit 1" 2>/dev/null); [ -n "$K" ] || K=$(q "select secret_key from nango._nango_environments where name='dev' limit 1" 2>/dev/null)
echo "key length ${#K}"
# The second start has an encryption key, which the connection sessions need. Nango then encrypts the secret we read above.
export NANGO_ENCRYPTION_KEY=$(openssl rand -base64 32); docker compose up -d nango-server >> $O/up.txt 2>&1; sleep 8
for i in $(seq 1 60); do curl -sf http://localhost:3003/health > /dev/null && break; sleep 3; done
for d in $(docker exec nango-server sh -c "find / -type d -name template-logos -not -path '/proc/*' 2>/dev/null"); do for p in arabyhost arabybot; do docker cp packages/webapp/public/images/template-logos/$p.svg nango-server:$d/ && echo "logo in $d"; done; done; curl -s -o /dev/null -w "logo HTTP %{http_code}\n" http://localhost:3003/images/template-logos/arabyhost.svg
A="Authorization: Bearer $K"; J="Content-Type: application/json"; H=http://localhost:3003
for p in arabyhost arabybot; do N=ArabyHost; [ $p = arabybot ] && N=ArabyBot
  echo "== $p"; curl -s "$H/providers/$p" -H "$A" | cut -c1-900; echo
  curl -s -X POST $H/integrations -H "$A" -H "$J" -d "{\"unique_key\":\"$p\",\"provider\":\"$p\",\"display_name\":\"$N\"}" | cut -c1-300; echo
done
conn() { # provider, api key, label
  S=$(curl -s -X POST $H/connect/sessions -H "$A" -H "$J" -d "{\"tags\":{\"end_user_id\":\"$3\"},\"allowed_integrations\":[\"$1\"]}"); T=$(echo "$S" | python3 -c "import json,sys;print(json.load(sys.stdin).get('data',{}).get('token',''))"); [ -n "$T" ] || echo "session: $S" | cut -c1-300
  R=$(curl -s -w ' HTTP %{http_code}' -X POST "$H/api-auth/api-key/$1?connect_session_token=$T" -H "$J" -d "{\"apiKey\":\"$2\"}"); echo "-- $3: $R" | cut -c1-400; C=$(echo "$R" | grep -oE '"connectionId":"[^"]+"' | cut -d'"' -f4)
}
W=ahdp_$(openssl rand -hex 24); B=abk_$(openssl rand -hex 24)
conn arabyhost ahdp_test ah-right; CID=$C
for e in account domains 'prices' 'domains/check?domain=example.com'; do echo "proxy $e: $(curl -s -w ' HTTP %{http_code}' "$H/proxy/$e" -H "$A" -H "Provider-Config-Key: arabyhost" -H "Connection-Id: $CID" | tail -c 260)"; done
conn arabyhost "$W" ah-wrong
conn arabybot "$B" ab-wrong
echo "import without a check: $(curl -s -w ' HTTP %{http_code}' -X POST $H/connections -H "$A" -H "$J" -d "{\"provider_config_key\":\"arabybot\",\"connection_id\":\"ab-direct\",\"credentials\":{\"type\":\"API_KEY\",\"apiKey\":\"$B\"}}" | cut -c1-300)"
echo "proxy /api/v1/me with a made-up key: $(curl -s -w ' HTTP %{http_code}' "$H/proxy/api/v1/me" -H "$A" -H "Provider-Config-Key: arabybot" -H "Connection-Id: ab-direct" | cut -c1-300)"
for p in arabyhost arabybot; do S=$(curl -s -X POST $H/connect/sessions -H "$A" -H "$J" -d "{\"tags\":{\"end_user_id\":\"form\"},\"allowed_integrations\":[\"$p\"]}"); echo "$S" | python3 -c "import json,sys;print(json.load(sys.stdin).get('data',{}).get('token',''))" > $O/../tok-$p; done
docker compose logs nango-server 2>&1 | tail -40 | cut -c1-300 > $O/server.txt
