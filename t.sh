set -x
O=$PWD/../out; cd ea; git init -q . ; git add -A >/dev/null; git -c user.name=t -c user.email=t@t commit -qm t
docker compose -f tests/docker-compose.yml --project-name elastalert build tox > $O/build.log 2>&1; tail -3 $O/build.log
docker compose -f tests/docker-compose.yml --project-name elastalert run --rm tox tox -c tests/tox.ini > $O/tox.log 2>&1; echo "tox exit $?"; grep -nE 'passed|failed|error|arabybot|flake8|build succeeded|congratulations' $O/tox.log | cut -c1-220 | tail -40
# the page as the documentation build makes it
docker compose -f tests/docker-compose.yml --project-name elastalert run --rm tox sh -c 'cd docs && sphinx-build -q -b html -W source /home/elastalert/docs/build/html 2>&1 | tail -5; ls build/html | head' ; cp docs/build/html/alerts.html $O/ 2>/dev/null
# a real Elasticsearch and the image of this repository, the shipped address answered by a stand-in with a certificate of our own
mkdir -p /tmp/t && cd /tmp/t
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com 2>/dev/null; chmod 644 k.pem
cd - ; docker build -q -t ea2 . | tail -1
docker network create n1; docker run -d --name es --network n1 -e discovery.type=single-node -e xpack.security.enabled=false -e ES_JAVA_OPTS='-Xms512m -Xmx512m' docker.elastic.co/elasticsearch/elasticsearch:9.2.0 >/dev/null
for i in $(seq 60); do docker run --rm --network n1 curlimages/curl -s es:9200 >/dev/null && break; sleep 2; done
docker run -d --name fake --network n1 --network-alias app.arabybot.com -v /tmp/t:/tmp/t -v $PWD/../fake.py:/fake.py python:3.13-slim python /fake.py 1
mkdir -p /tmp/t/rules
cat > /tmp/t/config.yaml <<Y
rules_folder: /opt/elastalert/rules
run_every: {seconds: 5}
buffer_time: {minutes: 15}
es_host: es
es_port: 9200
writeback_index: elastalert_status
alert_time_limit: {days: 2}
Y
cat > /tmp/t/rules/r.yaml <<Y
name: Failed logins
type: any
index: logs-*
filter: [{query: {match_all: {}}}]
realert: {seconds: 0}
alert: [arabybot]
arabybot_send_key: abk_right
arabybot_to: ["12025550199", "12025550123"]
arabybot_template: server_alert
arabybot_template_language: ar
alert_text: "محاولة دخول فاشلة من {0}"
alert_text_args: [host]
Y
docker run --rm --network n1 curlimages/curl -s -XPOST 'es:9200/logs-1/_doc?refresh=true' -H 'content-type: application/json' -d "{\"@timestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"host\":\"web1\"}"
echo; docker run -d --name ea --network n1 -v /tmp/t:/tmp/t -v /tmp/t/config.yaml:/opt/elastalert/config.yaml -v /tmp/t/rules:/opt/elastalert/rules -e REQUESTS_CA_BUNDLE=/tmp/t/c.pem ea2 --verbose
sleep 45; docker logs ea 2>&1 | grep -iE 'arabybot|sent|error|traceback|alerts' | cut -c1-400 | tail -25
echo FAKE; docker logs fake 2>&1 | tail -20
