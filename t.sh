mkdir -p ../out
( npm init -y; npm pkg set type=module; npm i playwright @bpmn-io/element-templates-validator camunda-bpmn-js ) >/dev/null 2>&1; timeout 100 npx playwright install --with-deps chromium >/dev/null 2>&1; node val.mjs; timeout 90 node shot.mjs
true
