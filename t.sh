set -u; gunzip -f world.*.gz; exec > >(tee ../out/sum.txt) 2>&1; mkdir -p ../out
echo "== MySQL"; sudo systemctl start mysql; mysql --version
M="mysql -uroot -proot --local-infile=0 --default-character-set=utf8mb4"
for f in world arab; do $M -e "create database $f" 2>/dev/null; ( time $M $f < $f.mysql ) 2>&1 | grep -v Warning | grep -v "^$\|user\|sys"; $M $f -e "select (select count(*) from countries) co,(select count(*) from states) st,(select count(*) from cities) ci,(select count(*) from cities where state_code is null) nostate; select c.name_ar,c.name_fr,s.name_ar st,c.latitude from cities c join states s on s.code=c.state_code where c.id in (360630,2553604); show index from cities" 2>/dev/null | cut -f1-6; done
$M -e "create database short" 2>/dev/null; $M short < short.mysql 2>&1 | grep -v Warning; $M short -e "show tables; select * from shop1_cities limit 2" 2>/dev/null
$M world -e "select name from cities where name like '%''%' limit 3; select count(*) wrong from cities where name like '%?%'" 2>/dev/null
echo "== MariaDB 10.6 and 11"; for v in 10.6 11.4; do docker run -d --name m$v -e MARIADB_ROOT_PASSWORD=x -e MARIADB_DATABASE=w mariadb:$v >/dev/null 2>&1; for i in $(seq 40); do docker exec m$v mariadb -uroot -px -h127.0.0.1 w -e "select 1" >/dev/null 2>&1 && break; sleep 2; done; docker exec -i m$v mariadb -uroot -px w < world.mysql && docker exec m$v mariadb -uroot -px --default-character-set=utf8mb4 w -e "select version(), count(*), (select name_ar from cities where id=360630) x from cities"; done
echo "== PostgreSQL"; sudo systemctl start postgresql; psql --version; for f in world arab; do sudo -u postgres createdb $f; cat $f.postgres | sudo -u postgres psql -q -v ON_ERROR_STOP=1 $f && sudo -u postgres psql -At $f -c "select (select count(*) from countries),(select count(*) from states),count(*),(select name_ar from cities where id=360630) from cities"; done
echo "== SQLite"; sqlite3 --version; for f in world arab; do sqlite3 $f.db < $f.sqlite && sqlite3 $f.db "pragma foreign_key_check; select (select count(*) from countries),(select count(*) from states),count(*),(select name_ar from cities where id=360630) from cities"; done
echo "== JSON, CSV, PHP"; for f in world arab; do python3 - $f <<'P'
import json,csv,sys
f=sys.argv[1]; d=json.load(open(f+'.json',encoding='utf-8')); c=d['countries']; print(len(c),sum(len(x['states']) for x in c),sum(len(s['cities']) for x in c for s in x['states'])+sum(len(x.get('cities',[])) for x in c))
r=list(csv.DictReader(open(f+'.csv',encoding='utf-8-sig',newline=''))); print(len(r),r[0]); assert all(None not in x and None not in x.values() for x in r)
P
php -l $f.woo; done
cat > w.php <<'P'
<?php $F=[]; function add_filter($n,$f){global $F;$F[$n]=$f;} require $argv[1]; $s=$F['woocommerce_states'](['EG'=>['EGC'=>'x']]); echo count($s),' ',count($s['EG']),' ',$s['SA']['SA-01'],"\n";
P
cp arab.woo a.php; php w.php ./a.php
exit 0
