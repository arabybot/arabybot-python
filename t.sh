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
exit 0
