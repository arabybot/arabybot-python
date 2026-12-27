set -x
O=$PWD/../out; R=$PWD
mkdir -p /tmp/t; ( cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com,DNS:graph.facebook.com 2>/dev/null; chmod 644 k.pem )
docker network create n1; docker run -d --name fake --network n1 --network-alias app.arabybot.com --network-alias graph.facebook.com -v /tmp/t:/tmp/t -v $R/fake.py:/fake.py python:3.13-slim python /fake.py
docker run -d --name ds --network n1 -p 12345:12345 -p 25333:25333 apache/dolphinscheduler-standalone-server:dev 2>&1 | tail -1
docker cp /tmp/t/c.pem ds:/tmp/c.pem; docker exec -u 0 ds sh -c 'k=$(find / -name cacerts -not -path "/proc/*" 2>/dev/null | head -1); echo $k; keytool -importcert -noprompt -trustcacerts -alias fake -file /tmp/c.pem -keystore $k -storepass changeit'
docker restart ds; sleep 25; docker ps -a --format '{{.Names}} {{.Status}}'
timeout 600 python3 drive.py; echo "drive $?"
docker logs ds 2>&1 | grep -iE 'http alert|send .*fail|ERROR' | cut -c1-260 | tail -12
echo FAKE; docker logs fake 2>&1 | cut -c1-1900 | tail -12
