set -x
O=$PWD/../out; R=$PWD; mkdir -p /tmp/t
( cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout ca.key -out myca.pem -subj /CN=trial-ca -addext basicConstraints=critical,CA:TRUE -addext keyUsage=critical,keyCertSign 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout k.pem -out r.csr -subj /CN=app.arabybot.com 2>/dev/null
printf 'subjectAltName=DNS:app.arabybot.com,DNS:graph.facebook.com\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n' > ext; openssl x509 -req -in r.csr -CA myca.pem -CAkey ca.key -CAcreateserial -days 2 -extfile ext -out c.pem 2>/dev/null; chmod 644 k.pem )
docker network create n1
docker run -d --name fake --network n1 --network-alias app.arabybot.com --network-alias graph.facebook.com -v /tmp/t:/tmp/t -v $R/fake.py:/fake.py python:3.13-slim python /fake.py
IMG=public.ecr.aws/zinclabs/openobserve:latest; docker pull -q $IMG; docker image inspect -f '{{json .Config.Labels}} {{json .Config.Env}} {{.Created}}' $IMG | cut -c1-500
docker create --name oo0 $IMG; docker cp -L oo0:/etc/ssl/certs/ca-certificates.crt /tmp/t/ca.crt || curl -s https://curl.se/ca/cacert.pem -o /tmp/t/ca.crt; cat /tmp/t/ca.crt /tmp/t/myca.pem > /tmp/t/all.crt; grep -c BEGIN /tmp/t/all.crt
docker run -d --name oo --network n1 -p 5080:5080 -e ZO_DATA_DIR=/data -e ZO_ROOT_USER_EMAIL=root@example.com -e ZO_ROOT_USER_PASSWORD='Complexpass#123' -e ZO_SKIP_SSRF_CHECKS=true -e SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt -v /tmp/t/all.crt:/etc/ssl/certs/ca-certificates.crt:ro $IMG
for i in $(seq 40); do curl -s -o /dev/null http://127.0.0.1:5080/healthz && break; sleep 3; done; sleep 5; docker ps -a --format '{{.Names}} {{.Status}}'
curl -s http://127.0.0.1:5080/config | cut -c1-200
timeout 400 python3 drive.py; echo "drive $?"
docker logs oo 2>&1 | grep -E 'ERROR|WARN' | cut -c1-330 | tail -12
echo FAKE; docker logs fake 2>&1 | cut -c1-1500 | tail -15
