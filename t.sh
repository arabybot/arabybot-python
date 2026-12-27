D="$PWD"; mkdir -p w/private; echo in > w/private/index.html; echo out > w/index.html
printf 'AuthType Basic\nAuthName "Private area"\nAuthUserFile /pw.txt\nRequire valid-user\n' > w/private/.htaccess
printf 'server { listen 80; root /w; location /private/ { auth_basic "Private area"; auth_basic_user_file /pw.txt; } }\n' > n.conf
chmod -R a+rX w pw.txt
try() { for u in bcrypt apr1 sha; do echo "$1 $u right=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:just-a-test-123" http://localhost:$2/private/) wrong=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:nope" http://localhost:$2/private/)"; done; echo "$1 open page $(curl -s http://localhost:$2/) none=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:$2/private/)"; }
docker run -d --name h -p 8081:80 -v "$D/w:/usr/local/apache2/htdocs:ro" -v "$D/pw.txt:/pw.txt:ro" httpd:2.4 sh -c "sed -i 's/AllowOverride None/AllowOverride All/' conf/httpd.conf; httpd-foreground" > /dev/null
docker run -d --name n1 -p 8082:80 -v "$D/w:/w:ro" -v "$D/pw.txt:/pw.txt:ro" -v "$D/n.conf:/etc/nginx/conf.d/default.conf:ro" nginx:latest > /dev/null
docker run -d --name n2 -p 8083:80 -v "$D/w:/w:ro" -v "$D/pw.txt:/pw.txt:ro" -v "$D/n.conf:/etc/nginx/conf.d/default.conf:ro" nginx:alpine > /dev/null
docker run -d --name n3 -p 8084:80 -v "$D/w:/w:ro" -v "$D/pw.txt:/pw.txt:ro" -v "$D/n.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.18 > /dev/null
sed 's/^/          /' pw.txt > /dev/null
B=$(sed -n 's/^bcrypt://p' pw.txt | sed 's/\$/$$/g'); A=$(sed -n 's/^apr1://p' pw.txt | sed 's/\$/$$/g'); S=$(sed -n 's/^sha://p' pw.txt)
cat > compose.yml <<Y
services:
  traefik:
    image: traefik:v3
    command: ["--providers.docker=true", "--providers.docker.exposedbydefault=false", "--entrypoints.web.address=:80"]
    ports: ["8085:80"]
    volumes: ["/var/run/docker.sock:/var/run/docker.sock:ro"]
  app:
    image: traefik/whoami
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.app.rule=PathPrefix(\`/private\`)"
      - "traefik.http.middlewares.private.basicauth.users=bcrypt:$B,apr1:$A,sha:$S"
      - "traefik.http.routers.app.middlewares=private"
Y
docker compose -f compose.yml up -d 2>&1 | tail -2
sleep 8
try httpd 8081; try nginx-debian 8082; try nginx-alpine 8083; try nginx-1.18-buster 8084
for u in bcrypt apr1 sha; do echo "traefik $u right=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:just-a-test-123" http://localhost:8085/private/) wrong=$(curl -s -o /dev/null -w '%{http_code}' -u "$u:nope" http://localhost:8085/private/)"; done
docker logs n3 2>&1 | grep -i crypt | head -3; docker logs n1 2>&1 | grep -i crypt | head -3; docker exec n3 cat /etc/os-release | head -1; docker logs h 2>&1 | grep -i auth | tail -3
