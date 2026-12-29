mkdir -p ../out
C=8.10.16; K=8.10.12
( npm init -y; npm pkg set type=module; npm i playwright @bpmn-io/element-templates-validator camunda-bpmn-js ) >/dev/null 2>&1
if [ "$C" = 8.10.16 ]; then timeout 100 npx playwright install --with-deps chromium >/dev/null 2>&1; timeout 30 node val.mjs; timeout 90 node shot.mjs; fi
node c/test/mock-api.mjs > mock.log 2>&1 &
echo "=== Camunda $C, connectors $K $(date +%T)"
timeout 200 docker pull -q camunda/camunda:$C; timeout 200 docker pull -q camunda/connectors-bundle:$K; echo "pulled $(date +%T)"
docker run -d --name cam --network host -e SPRING_PROFILES_ACTIVE=broker,standalone -e CAMUNDA_DATA_SECONDARYSTORAGE_TYPE=none -e CAMUNDA_SECURITY_AUTHENTICATION_UNPROTECTEDAPI=true -e CAMUNDA_SECURITY_AUTHORIZATIONS_ENABLED=false camunda/camunda:$C | cut -c1-12
for i in $(seq 1 45); do curl -m 3 -sf -o /dev/null http://localhost:8080/v2/topology && break; sleep 2; done; curl -m 3 -s http://localhost:8080/v2/topology | head -c 300; echo " $(date +%T)"
docker run -d --name con --network host -e SERVER_PORT=8086 -e CAMUNDA_CLIENT_MODE=self-managed -e CAMUNDA_CLIENT_GRPCADDRESS=http://localhost:26500 -e CAMUNDA_CLIENT_RESTADDRESS=http://localhost:8080 -e CAMUNDA_CLIENT_AUTH_METHOD=none -e CAMUNDA_CONNECTOR_POLLING_ENABLED=false -e ARABYBOT_SEND_KEY=abk_test camunda/connectors-bundle:$K | cut -c1-12
for i in $(seq 1 30); do curl -m 3 -sf -o /dev/null http://localhost:8086/actuator/health && break; sleep 2; done; echo "connectors $(date +%T)"
timeout 240 node c/test/run.mjs 2>&1 | cut -c1-500; echo "done $(date +%T)"
curl -m 3 -s localhost:8099/calls | head -c 1500; echo
docker logs con 2>&1 | grep -iE 'ERROR|WARN|secret' | sed -E 's/^[0-9T:.Z -]+//' | sort | uniq -c | sort -rn | cut -c1-400 | head -14
docker logs cam 2>&1 | tail -5 | cut -c1-300
true
