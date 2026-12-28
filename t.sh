cd "$(dirname "$0")"; mkdir -p ../out; exec > ../out/all.txt 2>&1
for v in 3 4 5 6-snapshot; do
 echo "######## $v"; n=fb$v
 docker run -d --name $n -e FIREBIRD_ROOT_PASSWORD=pw -e FIREBIRD_DATABASE=t.fdb -e FIREBIRD_DATABASE_DEFAULT_CHARSET=UTF8 firebirdsql/firebird:$v >/dev/null 2>&1 || continue
 for i in $(seq 1 30); do docker exec $n sh -c 'ls /var/lib/firebird/data/t.fdb' >/dev/null 2>&1 && break; sleep 1; done; sleep 3
 for f in key page; do echo "==== $v $f"; timeout 300 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; isql -q -ch UTF8 -u SYSDBA -p pw localhost:/var/lib/firebird/data/t.fdb' < $f.sql; done
 timeout 200 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; gbak -b -user SYSDBA -pas pw localhost:/var/lib/firebird/data/t.fdb /tmp/t.fbk && gbak -c -user SYSDBA -pas pw /tmp/t.fbk localhost:/var/lib/firebird/data/r.fdb && echo restored'
 timeout 60 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; isql -q -ch UTF8 -u SYSDBA -p pw localhost:/var/lib/firebird/data/r.fdb' < after.sql
done
true
