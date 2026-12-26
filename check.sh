#!/bin/bash
# our guide on a small server of our own, then the two commands a reader would copy
O=$PWD/../out; mkdir -p w; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout w/key.pem -out w/cert.pem -days 30 -subj /CN=localhost -addext subjectAltName=DNS:localhost 2>/dev/null; chmod 644 w/*.pem; echo 'User-agent: *' > pages/robots.txt
cat > w/nginx.conf <<'N'
server {
    listen 443 ssl;
    listen 443 quic reuseport;
    http2 on;
    server_name localhost;
    ssl_certificate     /w/cert.pem;
    ssl_certificate_key /w/key.pem;
    add_header Alt-Svc 'h3=":443"; ma=86400' always;
    add_header Cache-Control no-cache always;
    root /pages; charset utf-8;
}
N
docker run -d --name guide -p 443:443 -p 443:443/udp -v $PWD/w:/w:ro -v $PWD/pages:/pages:ro -v $PWD/w/nginx.conf:/etc/nginx/conf.d/default.conf:ro nginx:latest; sleep 3; docker logs guide 2>&1 | tail -2
SPKI=$(openssl x509 -in w/cert.pem -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64)
timeout 240 node check.mjs "$SPKI"; docker rm -f guide
echo '$ docker run --rm fedora curl ... arabyhost.com'; docker run --rm fedora curl -sS -o /dev/null -w '%{http_version}\n' --http3-only https://arabyhost.com/ 2>/dev/null; echo "exit $?"
echo '$ the same on a site of ours without a CDN'; docker run --rm fedora curl -sS -m 20 -o /dev/null -w '%{http_version}\n' --http3-only https://arabicode.com/; echo "exit $?"
docker run --rm nginx:latest sh -c 'nginx -V 2>&1 | grep -o http_v3_module'
