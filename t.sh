mkdir -p ../out; export IMG=ghcr.io/nodebb/nodebb:4.15.0
export PW="t$(openssl rand -hex 10)A1"
docker pull -q redis:7-alpine; docker pull -q ${IMG:-ghcr.io/nodebb/nodebb:latest}; docker run -d --name redis --network host redis:7-alpine >/dev/null
( npm init -y >/dev/null 2>&1; npm i playwright 2>&1 | tail -1; npx playwright install --with-deps chromium 2>&1 | tail -1 )
sudo apt-get install -y fonts-noto-core 2>&1 | tail -1
docker run -d --name nb --network host -v $PWD/p:/p -v $PWD/in.sh:/in.sh -e NODEBB_URL=http://localhost:4567 -e NODEBB_DB=redis -e NODEBB_DB_HOST=127.0.0.1 -e NODEBB_DB_PORT=6379 -e NODEBB_ADMIN_USERNAME=admin -e NODEBB_ADMIN_PASSWORD="$PW" -e NODEBB_ADMIN_EMAIL=admin@example.org --entrypoint bash ${IMG:-ghcr.io/nodebb/nodebb:latest} /in.sh
node api.mjs & 
for i in $(seq 1 90); do curl -sf -o /dev/null http://localhost:4567/api/config && break; sleep 4; done
docker logs nb 2>&1 | grep -E "nodebb-plugin|Ready|NodeBB v" | tail -8 | cut -c1-220
echo ======; timeout 240 node web.mjs 2>&1 | sed "s/$PW/***/g"
echo ======; docker logs nb 2>&1 | grep -iE 'arabybot|arabic|error|warn' | sed "s/$PW/***/g" | tail -25 | cut -c1-300
ls ../out; true
