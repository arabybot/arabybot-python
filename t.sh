IMG=artifacts.software-univention.de/nubus/images/keycloak:26.8.3-nubus1
export JAVA_HOME=$JAVA_HOME_21_X64; export PATH=$JAVA_HOME/bin:$PATH
docker pull -q $IMG; docker pull -q postgres:16
mvn -q --batch-mode --no-transfer-progress package -DskipTests > mvn.log 2>&1; echo "mvn $?"
docker network create n1 >/dev/null
docker run -d --name db --network n1 -e POSTGRES_USER=keycloak -e POSTGRES_PASSWORD=pw -e POSTGRES_DB=keycloak postgres:16 >/dev/null
sleep 8
up() { docker run -d --name keycloak --network n1 -p 8180:8180 -e KC_HTTP_PORT=8180 -e KEYCLOAK_ADMIN=admin -e KEYCLOAK_ADMIN_PASSWORD=adminpw -e KC_DB_URL=jdbc:postgresql://db:5432/keycloak -e KC_DB_USERNAME=keycloak -e KC_DB_PASSWORD=pw $IMG start --hostname-strict=false --http-relative-path=/ --http-enabled=true --proxy-headers xforwarded --cache=ispn --cache-stack=jdbc-ping --db=postgres --transaction-xa-enabled=false >/dev/null; }
ready() { for i in $(seq 90); do curl -sf -o /dev/null http://localhost:8180/realms/master && return; sleep 2; done; echo "NOT READY"; docker logs keycloak 2>&1 | tail -15; }
D=/var/lib/univention-appcenter/apps/keycloak/local; sudo mkdir -p $D/hooks/post-upgrade.d
sudo cp target/keycloak-whatsapp-otp-1.1.0.jar $D/keycloak-whatsapp-otp.jar; sudo cp nubus/arabybot-whatsapp-otp $D/hooks/post-upgrade.d/; sudo chmod 755 $D/hooks/post-upgrade.d/arabybot-whatsapp-otp
up; ready; sudo run-parts $D/hooks/post-upgrade.d; sleep 3; ready
docker exec db psql -U keycloak -d keycloak -c "update realm set ssl_required='NONE'" >/dev/null
echo "== with the file"; python3 miss.py setup; docker exec db psql -U keycloak -d keycloak -c "update realm set ssl_required='NONE'"; docker restart keycloak >/dev/null; sleep 3; ready; python3 miss.py login
echo "== new container without the file"; docker stop keycloak >/dev/null; docker rename keycloak old1; up; ready; python3 miss.py login console
docker logs keycloak 2>&1 | grep -iE 'Unable to find|ERROR' | head -4 | cut -c1-260
echo "== way out: bind browser again"; python3 miss.py bind=browser login
python3 miss.py bind=whatsapp-2fa login
echo "== the script again"; sudo run-parts $D/hooks/post-upgrade.d; sleep 3; ready; python3 miss.py login
true
