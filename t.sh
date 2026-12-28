mkdir -p ../out
IMG=artifacts.software-univention.de/nubus/images/keycloak:26.8.3-nubus1
export JAVA_HOME=$JAVA_HOME_21_X64; export PATH=$JAVA_HOME/bin:$PATH
( time docker pull -q $IMG ) 2>&1 | grep -E 'real|artifacts'
mvn -q --batch-mode --no-transfer-progress verify -Dnubus.image=$IMG > mvn.log 2>&1; echo "mvn exit $?"
grep -E 'Tests run|ERROR|FAIL|ROW|expected' mvn.log | cut -c1-300 | head -60
head -c 6000 target/failsafe-reports/*Nubus*.txt | grep -vE 'script|<link|^$' | head -40
cp target/pages/* ../out/ 2>/dev/null; ls target/*.jar
echo "=== the app's own command, with a database, and our script"
docker network create n1 >/dev/null
docker run -d --name db --network n1 -e POSTGRES_USER=keycloak -e POSTGRES_PASSWORD=pw -e POSTGRES_DB=keycloak postgres:16 >/dev/null
sleep 8
up() { docker run -d --name keycloak --network n1 -p 8180:8180 -e KC_HTTP_PORT=8180 -e KEYCLOAK_ADMIN=admin -e KEYCLOAK_ADMIN_PASSWORD=adminpw -e KC_DB_URL=jdbc:postgresql://db:5432/keycloak -e KC_DB_USERNAME=keycloak -e KC_DB_PASSWORD=pw $IMG start --hostname=ucs-sso-ng.example.org --http-relative-path=/ --http-enabled=true --proxy-headers xforwarded --cache=ispn --cache-stack=jdbc-ping --db=postgres --transaction-xa-enabled=false --health-enabled=true --metrics-enabled=true >/dev/null; }
ready() { for i in $(seq 90); do curl -sf -o /dev/null http://localhost:8180/realms/master && { echo "answers after $((i*2)) s"; return; }; sleep 2; done; echo "NOT READY"; docker logs keycloak 2>&1 | tail -15; }
has() { docker exec keycloak sh -c '/opt/keycloak/bin/kcadm.sh config credentials --config /tmp/k --server http://localhost:8180 --realm master --user admin --password adminpw >/dev/null 2>&1; /opt/keycloak/bin/kcadm.sh get authentication/authenticator-providers --config /tmp/k' | grep -c arabybot-whatsapp; }
D=/var/lib/univention-appcenter/apps/keycloak/local; sudo mkdir -p $D/hooks/post-upgrade.d
sudo cp target/keycloak-whatsapp-otp-1.1.0.jar $D/keycloak-whatsapp-otp.jar; sudo cp nubus/arabybot-whatsapp-otp $D/hooks/post-upgrade.d/; sudo chmod 755 $D/hooks/post-upgrade.d/arabybot-whatsapp-otp
up; ready; echo "before: $(has)"
sudo run-parts $D/hooks/post-upgrade.d; ready; echo "after the script: $(has)"
sudo run-parts $D/hooks/post-upgrade.d; echo "second run done"
docker stop keycloak >/dev/null; docker rename keycloak old; up; ready; echo "new container: $(has)"
sudo run-parts $D/hooks/post-upgrade.d; ready; echo "after the script: $(has)"
docker logs keycloak 2>&1 | grep -iE 'error|arabybot|warn' | head -8 | cut -c1-250
true
