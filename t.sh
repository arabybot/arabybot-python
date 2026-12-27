set -x
O=$PWD/../out; cd d; npm ci --no-audit --no-fund 2>&1 | tail -2; npx vitepress build 2>&1 | tail -6; ls .vitepress/dist/guide/notifications/arabybot.html .vitepress/dist/zh/guide/notifications/arabybot.html; cp .vitepress/dist/guide/notifications/arabybot.html $O/en.html; cp .vitepress/dist/zh/guide/notifications/arabybot.html $O/zh.html; cp .vitepress/dist/guide/notifications/index.html $O/index.html; cd ..
mkdir -p /tmp/t; cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com 2>/dev/null; chmod 644 k.pem; cd -
docker network create n1; docker run -d --name fake --network n1 --network-alias app.arabybot.com -v /tmp/t:/tmp/t -v $PWD/fake.py:/fake.py python:3.13-slim python /fake.py 0
docker run -d --name bz --network n1 -p 8090:8090 -e SSL_CERT_FILE=/tmp/t/c.pem -e USER_EMAIL=a@example.com -e USER_PASSWORD=trial-only-12345 -v /tmp/t:/tmp/t henrygd/beszel:latest
sleep 12; docker logs bz 2>&1 | tail -5; docker exec bz /beszel --version
T=$(curl -s localhost:8090/api/collections/users/auth-with-password -H 'content-type: application/json' -d '{"identity":"a@example.com","password":"trial-only-12345"}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')
set +x; t(){ curl -s localhost:8090/api/beszel/test-notification -H "Authorization: $T" -H 'content-type: application/json' -d "{\"url\":\"$1\"}"; echo; }
B='generic://app.arabybot.com/api/v1/messages/template?template=json&titlekey=header&messagekey=variables&@authorization=Bearer+'
t "${B}abk_right&\$to=14155550123&\$template=server_alert&\$language=en"; t "${B}abk_wrong&\$to=14155550123&\$template=server_alert&\$language=en"
echo FAKE; docker logs fake 2>&1 | tail
