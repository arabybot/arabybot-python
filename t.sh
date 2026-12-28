cd "$(dirname "$0")"; mkdir -p ../out; exec > ../out/all.txt 2>&1
for v in 3 4 5 6-snapshot; do
 echo "######## $v"; n=fb$v
 docker run -d --name $n -e FIREBIRD_ROOT_PASSWORD=pw -e FIREBIRD_DATABASE=t.fdb -e FIREBIRD_DATABASE_DEFAULT_CHARSET=UTF8 firebirdsql/firebird:$v >/dev/null || continue
 for i in $(seq 1 30); do docker exec $n sh -c 'ls /var/lib/firebird/data/t.fdb' >/dev/null 2>&1 && break; sleep 1; done; sleep 3
 docker images firebirdsql/firebird:$v --format '{{.Tag}} {{.CreatedSince}}'
 for f in pairs win fn; do echo "==== $v $f"; timeout 200 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; isql -q -ch UTF8 -u SYSDBA -p pw localhost:/var/lib/firebird/data/t.fdb' < $f.sql; done
done
true
