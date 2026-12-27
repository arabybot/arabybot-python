set -x
O=$PWD/../out; R=$PWD; node -v
mkdir -p /tmp/t/logs; ( cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com,DNS:graph.facebook.com 2>/dev/null; chmod 644 k.pem )
python3 blocks.py; cat /tmp/t/profiles.yaml
docker network create n1; docker run -d --name fake --network n1 --network-alias app.arabybot.com --network-alias graph.facebook.com -v /tmp/t:/tmp/t -v $R/fake.py:/fake.py python:3.13-slim python /fake.py
: > /tmp/t/logs/auth.log; printf 'filenames:\n  - /logs/auth.log\nlabels:\n  type: syslog\n' > /tmp/t/acquis.yaml
docker run -d --name cs --network n1 -e COLLECTIONS=crowdsecurity/sshd -e DISABLE_ONLINE_API=true -v csdata:/var/lib/crowdsec/data -v /tmp/t/logs:/logs -v /tmp/t/acquis.yaml:/etc/crowdsec/acquis.yaml crowdsecurity/crowdsec:latest
for i in $(seq 25); do docker exec cs cscli lapi status >/dev/null 2>&1 && break; sleep 2; done
docker ps -a --format '{{.Names}} {{.Status}}'; docker logs cs 2>&1 | tail -25 | cut -c1-300
docker inspect -f '{{.State.Running}}' cs | grep -q true || exit 0
docker exec cs cscli version 2>&1 | head -2
docker exec -i cs sh -c 'cat >> /etc/ssl/certs/ca-certificates.crt' < /tmp/t/c.pem
docker cp /tmp/t/profiles.yaml cs:/etc/crowdsec/profiles.yaml
for n in meta araby; do
 echo "=== $n"; docker cp /tmp/t/$n.yaml cs:/etc/crowdsec/notifications/http.yaml; docker exec cs cscli notifications test http_default 2>&1 | tail -4
 docker restart cs >/dev/null; for i in $(seq 25); do docker exec cs cscli lapi status >/dev/null 2>&1 && break; sleep 2; done; sleep 5
 [ $n = meta ] && ip=198.51.100.7 || ip=203.0.113.9
 for i in $(seq 9); do echo "$(date '+%b %d %H:%M:%S') web1 sshd[12$i]: Failed password for invalid user admin$i from $ip port 4$i22 ssh2" >> /tmp/t/logs/auth.log; done
 sleep 20; docker exec cs cscli alerts list 2>&1 | tail -6
done
echo "=== wrong key"; sed 's/abk_right/abk_wrong/' /tmp/t/araby.yaml > /tmp/t/w.yaml; docker cp /tmp/t/w.yaml cs:/etc/crowdsec/notifications/http.yaml; docker exec cs cscli notifications test http_default 2>&1 | tail -4
docker logs cs 2>&1 | grep -iE 'http_default|notif|whatsapp|error' | cut -c1-300 | tail -12
echo FAKE; docker logs fake 2>&1 | tail -20
