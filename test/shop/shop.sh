#!/bin/bash
# shop.sh <plugin .tgz> <Medusa version> <report folder>: a real Medusa shop with the packed plugin, a purchase, a parcel and a cancellation
set -e
TGZ=$(realpath "$1"); V=$2; mkdir -p "$3"; OUT=$(realpath "$3"); HERE=$(cd "$(dirname "$0")"; pwd); W=$(mktemp -d)
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com -keyout $W/key.pem -out $W/cert.pem 2>/dev/null
grep -q app.arabybot.com /etc/hosts || echo "127.0.0.1 app.arabybot.com" | sudo tee -a /etc/hosts > /dev/null
sudo pkill -f arabybot.mjs || true; touch $W/calls; chmod 666 $W/calls
sudo "$(command -v node)" $HERE/arabybot.mjs $W > $OUT/standin.txt 2>&1 &
git clone -q https://github.com/medusajs/medusa-starter-default.git $W/shop; cd $W/shop
# The starter as it was for this version of Medusa
AT=$(git log --format=%h -S"\"@medusajs/medusa\": \"$V\"" -- package.json | tail -1); [ -n "$AT" ] && git checkout -q "$AT"
OLD=$(node -p 'require("./package.json").dependencies["@medusajs/medusa"]'); sed -i "s#\"$OLD\"#\"$V\"#" package.json
sed -i 's/"gb"/"eg"/g' src/scripts/seed.ts
npm install --no-audit --no-fund --legacy-peer-deps > $OUT/npm.txt 2>&1; npm install --no-audit --no-fund --legacy-peer-deps "$TGZ" >> $OUT/npm.txt 2>&1
cp $HERE/medusa-config.ts medusa-config.ts
export DATABASE_URL="postgres://postgres:postgres@localhost:5432/shop_${V//./_}" ARABYBOT_SEND_KEY=abk_test NODE_EXTRA_CA_CERTS=$W/cert.pem
psql -q "postgres://postgres:postgres@localhost:5432/postgres" -c "create database shop_${V//./_}"
npx medusa db:migrate > $OUT/migrate.txt 2>&1; npm run seed > $OUT/seed.txt 2>&1
npx medusa user -e admin@example.com -p supersecret > $OUT/user.txt 2>&1
KEY=$(psql -At "$DATABASE_URL" -c "select token from api_key where type='publishable' limit 1")
start() {
  npx medusa develop > $OUT/$1.txt 2>&1 &
  for i in $(seq 90); do curl -sf http://localhost:9000/health > /dev/null && return; sleep 1; done
  echo "The shop did not start"; tail -20 $OUT/$1.txt; exit 1
}
stop() {
  pkill -f "medusa develop" || true; fuser -s -k 9000/tcp || true
  for i in $(seq 40); do curl -s http://localhost:9000/health > /dev/null || return 0; sleep 0.5; done
  echo "The shop did not stop"; exit 1
}
R=0
start server; node $HERE/buy.mjs $W $KEY > $OUT/buy.txt 2>&1 || R=$?; stop
PLACED_TEMPLATE=not_there start refused; node $HERE/buy.mjs $W $KEY refused >> $OUT/buy.txt 2>&1 || R=$?; stop
N=$(wc -l < $W/calls); mkdir -p src/scripts; cp $HERE/text.ts src/scripts/text.ts; npx medusa exec ./src/scripts/text.ts > $OUT/text.txt 2>&1 || R=$?
[ $(($(wc -l < $W/calls) - N)) = 1 ] && tail -1 $W/calls >> $OUT/buy.txt || { echo "The text did not go exactly once" >> $OUT/buy.txt; R=1; }
cp $W/calls $OUT/calls.txt; sudo pkill -f arabybot.mjs || true; cat $OUT/refused.txt >> $OUT/server.txt
grep -iE "whatsapp|error" $OUT/server.txt | head -20 > $OUT/log.txt || true
echo "Medusa $V: exit $R"; cat $OUT/buy.txt; echo "-- shop log"; cat $OUT/log.txt; exit $R
