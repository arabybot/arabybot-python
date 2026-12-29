mkdir -p ../out
( npm init -y; npm pkg set type=module; npm i playwright @bpmn-io/element-templates-validator camunda-bpmn-js ) >/dev/null 2>&1; npx playwright install --with-deps chromium >/dev/null 2>&1
node val.mjs; timeout 90 node shot.mjs
node c/test/mock-api.mjs > mock.log 2>&1 &
one() { # camunda connectors
  echo "=== Camunda $1, connectors $2"
  docker run -d --name cam --network host -e SPRING_PROFILES_ACTIVE=broker,standalone -e CAMUNDA_DATA_SECONDARYSTORAGE_TYPE=none -e CAMUNDA_SECURITY_AUTHENTICATION_UNPROTECTEDAPI=true -e CAMUNDA_SECURITY_AUTHORIZATIONS_ENABLED=false camunda/camunda:$1 >/dev/null 2>&1
  for i in $(seq 1 60); do curl -sf -o /dev/null http://localhost:8080/v2/topology && break; sleep 2; done; curl -s http://localhost:8080/v2/topology | head -c 200; echo
  docker run -d --name con --network host -e SERVER_PORT=8086 -e CAMUNDA_CLIENT_MODE=self-managed -e CAMUNDA_CLIENT_GRPCADDRESS=http://localhost:26500 -e CAMUNDA_CLIENT_RESTADDRESS=http://localhost:8080 -e CAMUNDA_CLIENT_AUTH_METHOD=none -e CAMUNDA_CONNECTOR_POLLING_ENABLED=false -e ARABYBOT_SEND_KEY=abk_test camunda/connectors-bundle:$2 >/dev/null 2>&1
  for i in $(seq 1 40); do curl -sf -o /dev/null http://localhost:8086/actuator/health && break; sleep 2; done
  timeout 200 node c/test/run.mjs 2>&1 | cut -c1-400
  docker logs con 2>&1 | grep -iE 'ERROR|WARN|secret' | sort | uniq -c | sort -rn | cut -c1-330 | head -12
  docker logs cam 2>&1 | grep -iE ' ERROR ' | head -4 | cut -c1-300
  docker stop cam con >/dev/null; docker rename cam cam-$1; docker rename con con-$1
}
one 8.10.16 8.10.12; one 8.9.33 8.9.25; one 8.8.51 8.8.33
true
