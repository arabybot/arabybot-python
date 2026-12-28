cd "$(dirname "$0")"; mkdir -p ../out; exec > ../out/all.txt 2>&1
iconv -f UTF-8 -t CP1256 q1256.sql > q.cp1256
for v in 3 4 5 6-snapshot; do
 echo "######## $v"; n=fb$v
 docker run -d --name $n -e FIREBIRD_ROOT_PASSWORD=pw -e FIREBIRD_DATABASE=t.fdb -e FIREBIRD_DATABASE_DEFAULT_CHARSET=UTF8 firebirdsql/firebird:$v >/dev/null 2>&1 || continue
 for i in $(seq 1 30); do docker exec $n sh -c 'ls /var/lib/firebird/data/t.fdb' >/dev/null 2>&1 && break; sleep 1; done; sleep 3
 for f in ar_key a w; do echo "==== $v $f"; timeout 300 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; isql -q -ch UTF8 -u SYSDBA -p pw localhost:/var/lib/firebird/data/t.fdb' < $f.sql; done
 echo "==== $v win1256 client"; timeout 60 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; isql -q -ch WIN1256 -u SYSDBA -p pw localhost:/var/lib/firebird/data/t.fdb' < q.cp1256 | iconv -f CP1256 -t UTF-8
 echo "==== $v gbak"; timeout 200 docker exec -i $n sh -c 'export PATH=$PATH:/opt/firebird/bin; cd /var/lib/firebird/data; gbak -b -u SYSDBA -p pw localhost:/var/lib/firebird/data/t.fdb /tmp/t.fbk && gbak -c -u SYSDBA -p pw /tmp/t.fbk localhost:/var/lib/firebird/data/r.fdb && echo restored; echo "SET PLAN ON; SELECT id FROM customers WHERE ar_key(name) = ar_key(name) AND id = 200001; SELECT COUNT(*) FROM customers; SHOW INDEX CUSTOMERS;" | isql -q -ch UTF8 -u SYSDBA -p pw localhost:/var/lib/firebird/data/r.fdb'
done
true
