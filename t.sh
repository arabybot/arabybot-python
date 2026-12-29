mkdir -p ../out
C=8.8
if [ "$C" = 8.10 ]; then ( npm init -y; npm pkg set type=module; npm i playwright @bpmn-io/element-templates-validator camunda-bpmn-js ) >/dev/null 2>&1; timeout 100 npx playwright install --with-deps chromium >/dev/null 2>&1; timeout 30 node val.mjs; timeout 90 node shot.mjs; fi
echo "=== Camunda $C $(date +%T)"
git clone -q --depth 1 --filter=blob:none --sparse https://github.com/camunda/camunda-distributions d; cd d; git sparse-checkout set docker-compose/versions/camunda-$C; cd docker-compose/versions/camunda-$C; printf 'ARABYBOT_SEND_KEY=abk_test\nSECRET_ARABYBOT_SEND_KEY=abk_test\nCONNECTORS_SECRETARABYBOT_SEND_KEY=abk_test\n' >> connector-secrets.txt
timeout 300 docker compose up -d --wait 2>&1 | grep -vE 'Pull|Download|Extract|Verif|Waiting|Layer' | tail -12 | cut -c1-200; cd - >/dev/null; cd "$GITHUB_WORKSPACE"
docker pull -q node:24-alpine; docker pull -q node:24-alpine >/dev/null 2>&1; docker run -d --name mock --network camunda -p 8099:8099 -v $PWD/c:/c node:24-alpine node /c/test/mock-api.mjs | cut -c1-12
docker ps --format '{{.Names}} {{.Image}} {{.Status}}'; sleep 5
CAMUNDA_URL=http://localhost:8088 MOCK_URL=http://mock:8099 timeout 240 node c/test/run.mjs 2>&1 | cut -c1-500; echo "done $(date +%T)"
curl -m 3 -s localhost:8099/calls | head -c 700; echo
curl -m 5 -s -X POST -H 'content-type: application/json' localhost:8088/v2/incidents/search -d '{}' | head -c 1800; echo
docker logs connectors 2>&1 | grep -E ' (ERROR|WARN) ' | sed -E 's/^[0-9T:.Z -]+//' | sort | uniq -c | sort -rn | cut -c1-500 | head -10
true
