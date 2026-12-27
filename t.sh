set -x
O=$PWD/../out; R=$PWD; node -v; df -h . | tail -1; free -g | sed -n 2p
git clone -q --depth 1 https://github.com/logto-io/logto.git full; cd full; git log -1 --format=%h; grep -n '"packageManager"' package.json; grep -n '"node"' package.json
cp -r $R/connector-arabybot packages/connectors/; cp $R/arabybot-sms-connector.md .changeset/
npm i -g corepack@latest >/dev/null 2>&1; corepack enable; pnpm -v
timeout 420 pnpm i --no-frozen-lockfile > $O/install.log 2>&1; echo "install $?"; tail -5 $O/install.log
git diff --stat; git diff pnpm-lock.yaml > $O/lock.diff; wc -l $O/lock.diff
pnpm --filter @logto/connector-kit... build > $O/kit.log 2>&1; echo "kit $?"; tail -3 $O/kit.log
cd packages/connectors/connector-arabybot
for c in check build lint test; do timeout 200 pnpm $c > $O/$c.log 2>&1; echo "$c exit $?"; done
tail -45 $O/lint.log; tail -20 $O/check.log; tail -60 $O/test.log
npx prettier --check . ../../../.changeset/arabybot-sms-connector.md 2>&1 | tail -8
cd ../../..; npx changeset status 2>&1 | grep -i arabybot
