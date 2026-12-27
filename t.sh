openssl genrsa -out k.pem 2048 2>/dev/null; openssl rsa -in k.pem -pubout -outform DER 2>/dev/null | base64 -w0 > key.txt
python3 gen.py; python3 -m venv v; v/bin/pip -q install dns-zone-check 2>&1 | tail -1
docker run -d --name bind -v "$PWD:/w" --entrypoint sleep internetsystemsconsortium/bind9:9.20 3600 2>&1 | tail -1
docker run -d --name knot -v "$PWD:/w" --entrypoint sleep cznic/knot:latest 3600 2>&1 | tail -1
docker run -d --name pdns --user 0 -v "$PWD:/w" --entrypoint sleep powerdns/pdns-auth-50:latest 3600 2>&1 | tail -1
docker run -d --name nsd -v "$PWD:/w" --entrypoint sh alpine:edge -c "apk add --no-cache nsd > /apk.log 2>&1; sleep 3600" 2>&1 | tail -1; sleep 15
sleep 2; docker ps --format '{{.Names}} {{.Image}}'
docker exec nsd sh -c 'command -v nsd-checkzone || ls /usr/local/sbin /usr/sbin | grep nsd' > nsdbin.txt 2>&1; cat nsdbin.txt; head -1 nsdbin.txt > nsdbin
docker exec bind named-checkzone -v; docker exec knot kzonecheck --version; docker exec pdns pdnsutil --version; docker exec nsd sh -c 'nsd -v 2>&1 | head -1; cat /etc/alpine-release'; v/bin/dns-zone-check --version
python3 run.py
