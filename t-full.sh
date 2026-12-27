set -x
O=$PWD/../out; R=$PWD; mkdir -p /tmp/t; java -version
git clone -q https://github.com/apache/skywalking.git /tmp/sw; cd /tmp/sw; git checkout -q dbc4c52; git submodule update --init --recursive --quiet 2>&1 | tail -2
git config user.name x; git config user.email x@example.com; git am $R/wa.patch 2>&1 | tail -2; git diff --check HEAD~1; echo "whitespace $?"
docker run --rm -v $PWD:/github/workspace apache/skywalking-eyes header check 2>&1 | tail -4
./mvnw -B -q checkstyle:check -pl oap-server/server-alarm-plugin 2>&1 | tail -15; echo "checkstyle ${PIPESTATUS[0]}"
( time ./mvnw -B -ntp install -pl oap-server/server-alarm-plugin -am -DskipTests -Dcheckstyle.skip -Dgpg.skip ) 2>&1 | grep -vE '^\[INFO\] (---|$)' | tail -25
./mvnw -B -ntp test -pl oap-server/server-alarm-plugin -am -Dcheckstyle.skip -Dtest='org.apache.skywalking.oap.server.core.alarm.**' -Dsurefire.failIfNoSpecifiedTests=false 2>&1 | grep -E 'Tests run|FAIL|ERROR|BUILD|WhatsApp hook|expected:' | cut -c1-220 | tail -60
ls -la oap-server/server-alarm-plugin/target/*.jar
JAR=$(ls oap-server/server-alarm-plugin/target/server-alarm-plugin-*.jar | grep -v sources | head -1)
. <(grep -E '^SW_BANYANDB_COMMIT=' test/e2e-v2/script/env)
( cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com,DNS:graph.facebook.com 2>/dev/null; chmod 644 k.pem )
python3 $R/blocks.py docs/en/setup/backend/backend-alarm.md
docker network create n1
docker run -d --name fake --network n1 --network-alias app.arabybot.com --network-alias graph.facebook.com -v /tmp/t:/tmp/t -v $R/fake.py:/fake.py python:3.13-slim python /fake.py
docker run -d --name banyandb --network n1 ghcr.io/apache/skywalking-banyandb:$SW_BANYANDB_COMMIT standalone --measure-metadata-cache-wait-duration 1m --stream-metadata-cache-wait-duration 1m; sleep 10
docker create --name oap --network n1 -p 12800:12800 -p 1234:1234 -e SW_STORAGE=banyandb -e SW_STORAGE_BANYANDB_TARGETS=banyandb:17912 -e SW_TELEMETRY=prometheus -e SW_HEALTH_CHECKER=default ghcr.io/apache/skywalking/oap:latest 2>&1 | tail -1
docker inspect -f '{{.Created}} {{json .Config.Labels}}' ghcr.io/apache/skywalking/oap:latest
docker cp /tmp/t/alarm-settings.yml oap:/skywalking/config/alarm-settings.yml
docker cp oap:/skywalking/oap-libs /tmp/t/libs; OLD=$(ls /tmp/t/libs | grep server-alarm-plugin); echo "old $OLD"; docker cp $JAR oap:/skywalking/oap-libs/$OLD
docker cp /tmp/t/c.pem oap:/tmp/c.pem; docker start oap; sleep 5
docker exec -u 0 oap sh -c 'k=$(find / -name cacerts -not -path "/proc/*" 2>/dev/null | head -1); echo $k; keytool -importcert -noprompt -trustcacerts -alias fake -file /tmp/c.pem -keystore $k -storepass changeit'
docker restart oap
for i in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:12800/healthcheck && break; sleep 5; done; echo "ready after $((i*5)) s"; docker ps -a --format '{{.Names}} {{.Status}}'
docker logs oap 2>&1 | grep -iE 'whatsapp|alarm-settings' | cut -c1-900 | tail -5
python3 $R/feed.py 400 150; echo "ALARM PHASE"; docker logs fake 2>&1 | cut -c1-900
python3 $R/feed.py 10 240; echo "RECOVERY PHASE"; docker logs fake 2>&1 | cut -c1-900
curl -s http://127.0.0.1:1234 | grep -E 'alarm_http_delivery(_status)?_total' | cut -c1-200
docker logs oap 2>&1 | grep -E 'ERROR|WARN' | cut -c1-260 | tail -8
