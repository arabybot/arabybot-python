#!/bin/bash
# what the guide says, run for real
O=$PWD/../out; say(){ echo; echo "\$ $*"; }
{
say "curl --version (runner)"; curl --version | head -3
for i in curlimages/curl:latest alpine:latest debian:stable ubuntu:latest fedora:latest; do
  echo; echo "== $i"
  case $i in
    curlimages*) timeout 100 docker run --rm $i --version;;
    alpine*) timeout 100 docker run --rm $i sh -c 'apk add -q curl >/dev/null 2>&1; . /etc/os-release; echo $PRETTY_NAME; curl --version';;
    fedora*) timeout 200 docker run --rm $i sh -c '. /etc/os-release; echo $PRETTY_NAME; curl --version';;
    *) timeout 200 docker run --rm $i sh -c 'apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y curl >/dev/null 2>&1; . /etc/os-release; echo $PRETTY_NAME; curl --version';;
  esac 2>&1 | grep -E -i 'NAME|^curl|Features|Alpine|Debian|Ubuntu|Fedora'
done
} > $O/h3-curl-builds.txt 2>&1
H3=$(grep -B4 HTTP3 $O/h3-curl-builds.txt | grep '^== ' | head -1 | cut -c4-)
C="timeout 60 docker run --rm --network host -v $PWD/w:/w curlimages/curl:latest"
mkdir -p w; chmod 777 w
{
echo "curl with HTTP/3 found in: $H3"
say "curl -sSI --http3 https://arabyhost.com/en/"; $C -sSI --http3 https://arabyhost.com/en/ | head -12
for f in --http2 --http3 --http3-only; do say "curl -sS -o /dev/null -w '%{http_version} ...' $f arabyhost"; $C -sS -m 15 -o /dev/null -w '%{http_version} remote %{remote_ip} connect %{time_connect} tls %{time_appconnect} first byte %{time_starttransfer}\n' $f https://arabyhost.com/en/; done
for f in --http3 --http3-only; do say "$f github.com"; $C -sS -m 15 -o /dev/null -w '%{http_version} total %{time_total}\n' $f https://github.com/; echo "exit $?"; done
rm -f w/altsvc.txt; for i in 1 2; do say "curl --alt-svc altsvc.txt (run $i)"; $C -sS --alt-svc /w/altsvc.txt -o /dev/null -w '%{http_version}\n' https://caddyserver.com/; done; cat w/altsvc.txt
for i in 1 2 3; do for f in --http2 --http3-only; do $C -sS -o /dev/null -w "$f caddyserver connect %{time_connect} tls %{time_appconnect} first byte %{time_starttransfer}\n" $f https://caddyserver.com/; done; done
say "dig"; dig -v; for d in arabyhost.com cloudflare.com caddyserver.com github.com www.google.com; do echo "$d: $(dig +short HTTPS $d | tr '\n' ' ')"; done
say "alt-svc"; for d in arabyhost.com caddyserver.com github.com www.google.com nginx.org; do echo "$d: $(curl -sSI https://$d/ | grep -i ^alt-svc)"; done
} > $O/h3-curl.txt 2>&1
{
echo "== nginx"; docker run --rm nginx:latest nginx -V 2>&1 | tr ' ' '\n' | grep -E 'nginx/|openssl|http_v[23]|OpenSSL'; docker run --rm nginx:latest nginx -V 2>&1 | grep -E 'version|built with'
docker run --rm nginx:stable nginx -V 2>&1 | grep -E 'version|built with'
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout w/key.pem -out w/cert.pem -days 30 -subj /CN=localhost -addext subjectAltName=DNS:localhost 2>/dev/null; chmod 644 w/*.pem
cat > w/nginx.conf <<'N'
server {
    listen 443 ssl;
    listen 443 quic reuseport;
    http2 on;
    server_name localhost;
    ssl_certificate     /w/cert.pem;
    ssl_certificate_key /w/key.pem;
    add_header Alt-Svc 'h3=":443"; ma=86400' always;
    location / { return 200 "hello over $server_protocol\n"; default_type text/plain; }
}
N
echo "-- published TCP only: -p 443:443"
docker run -d --name n1 -p 443:443 -v $PWD/w:/w:ro -v $PWD/w/nginx.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest >/dev/null; sleep 3; docker logs n1 2>&1 | tail -3
$C -sSkI -m 8 https://localhost/ | head -8; $C -sSk -m 8 --http3-only https://localhost/; echo "exit $?"; $C -sSk -m 12 -w '%{http_version} in %{time_total}\n' --http3 https://localhost/; ss -lun 'sport = :443'; docker port n1; docker rm -f n1 >/dev/null
echo "-- published TCP and UDP: -p 443:443 -p 443:443/udp"
docker run -d --name n2 -p 443:443 -p 443:443/udp -v $PWD/w:/w:ro -v $PWD/w/nginx.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest >/dev/null; sleep 3
$C -sSk -m 8 --http3-only https://localhost/; echo "exit $?"; $C -sSk -m 8 -w '%{http_version} in %{time_total}\n' --http3 https://localhost/; ss -lun 'sport = :443'; docker port n2
SPKI=$(openssl x509 -in w/cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64)
timeout 120 node local.mjs "$SPKI" ; docker rm -f n2 >/dev/null
echo "-- the two listen lines without http2 on, without the header"
sed '/http2 on/d; /Alt-Svc/d' w/nginx.conf > w/n3.conf; docker run -d --name n3 -p 443:443 -p 443:443/udp -v $PWD/w:/w:ro -v $PWD/w/n3.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest >/dev/null; sleep 3; $C -sSkI -m 8 https://localhost/ | head -8;  $C -sSk -m 8 --http3-only https://localhost/; echo "exit $?"; docker rm -f n3 >/dev/null
echo "-- another add_header inside location"; sed 's/location \/ {/location \/ { add_header Cache-Control no-cache;/' w/nginx.conf > w/n5.conf; docker run -d --name n5 -p 443:443 -p 443:443/udp -v $PWD/w:/w:ro -v $PWD/w/n5.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest >/dev/null; sleep 3; $C -sSkI -m 8 https://localhost/ | head -8; docker rm -f n5 >/dev/null
echo "-- TLS 1.2 only in the server"; sed 's/http2 on;/http2 on; ssl_protocols TLSv1.2;/' w/nginx.conf > w/n4.conf; docker run -d --name n4 -p 443:443 -p 443:443/udp -v $PWD/w:/w:ro -v $PWD/w/n4.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest >/dev/null; sleep 3; docker logs n4 2>&1 | grep -v 'docker-entrypoint' | tail -4; $C -sSkI -m 8 https://localhost/ | head -3; $C -sSk -m 8 --http3-only https://localhost/; echo "exit $?"; docker rm -f n4 >/dev/null
echo; echo "== caddy"; docker run --rm caddy:latest caddy version
printf 'localhost {\n  tls internal\n  respond "hello over {http.request.proto}"\n}\n' > w/Caddyfile
docker run -d --name c1 -p 443:443 -p 443:443/udp -v $PWD/w/Caddyfile:/etc/caddy/Caddyfile:ro caddy:latest >/dev/null; sleep 5
$C -sSkI -m 8 https://localhost/ | head -6; $C -sSk -m 8 --http3-only https://localhost/; echo " exit $?"; docker logs c1 2>&1 | grep -i -E 'http/3|udp|buffer' | head -5; docker rm -f c1 >/dev/null
echo; echo "== openlitespeed"; docker run -d --name o1 -p 443:443 -p 443:443/udp litespeedtech/openlitespeed:latest >/dev/null; sleep 15; docker exec o1 /usr/local/lsws/bin/openlitespeed -v 2>&1 | head -5
$C -sSkI -m 8 https://localhost/ | head -12; $C -sSk -m 8 -o /dev/null -w '%{http_version}\n' --http3-only https://localhost/; echo "exit $?"; docker exec o1 sh -c 'grep -rn -i quic /usr/local/lsws/conf/*.conf | head'; docker rm -f o1 >/dev/null
echo; echo "== apache"; docker run --rm httpd:latest sh -c 'httpd -v; ls modules | grep -i -E "http|quic"'
echo; echo "== haproxy"; docker run --rm haproxy:latest haproxy -vv | grep -i -E 'version|quic'
} > $O/h3-servers.txt 2>&1
{
echo "== UDP 443 blocked on the way out"
sudo iptables -I OUTPUT -p udp --dport 443 -j DROP; sudo iptables -I DOCKER-USER -p udp --dport 443 -j DROP
say "--http3-only"; $C -sS -m 15 -o /dev/null -w '%{http_version} %{time_total}\n' --http3-only https://arabyhost.com/en/; echo "exit $?"
for i in 1 2 3; do say "--http3 (falls back)"; $C -sS -m 20 -o /dev/null -w '%{http_version} connect %{time_connect} total %{time_total}\n' --http3 https://arabyhost.com/en/; done
say "--http2"; $C -sS -m 20 -o /dev/null -w '%{http_version} connect %{time_connect} total %{time_total}\n' --http2 https://arabyhost.com/en/
timeout 300 node h3.mjs blocked
sudo iptables -D OUTPUT -p udp --dport 443 -j DROP; sudo iptables -D DOCKER-USER -p udp --dport 443 -j DROP
} > $O/h3-blocked.txt 2>&1
