#!/bin/bash
# The button, the JavaScript guard and the PHP guard with a real Cap server, which Docker starts here and removes again.
# CHROME=/path/to/chrome bash test/cap.sh [folder for pictures]
set -eu
cd "$(dirname "$0")"; P=whatsapp-guard-cap
end() { [ $? = 0 ] || docker logs --tail 30 $P 2>&1; docker rm -f $P $P-db > /dev/null 2>&1; docker network rm $P > /dev/null 2>&1; }
trap end EXIT
A=$(openssl rand -hex 24)
docker network create $P > /dev/null
docker run -d --name $P-db --network $P valkey/valkey:9-alpine > /dev/null
docker run -d --name $P --network $P -p 127.0.0.1:3000:3000 -e ADMIN_KEY="$A" -e VALKEY_URL=redis://$P-db:6379 -e CAP_UPDATE_CHECK=0 tiago2/cap:4 > /dev/null
for i in $(seq 60); do curl -sf -o /dev/null http://127.0.0.1:3000/health && break; sleep 1; done
CAP_URL=http://localhost:3000 CAP_ADMIN_KEY="$A" node cap.mjs "$@"
