mkdir -p ../out
docker run -d --name backup --hostname backup.example.com -v "$PWD":/t:ro debian:13 sleep 3000 >/dev/null
timeout 400 docker exec backup bash /t/srv.sh
true
