mkdir -p ../out
docker network create lab >/dev/null
docker run -d --name backup --hostname backup.example.com --network lab --network-alias backup.example.com -v "$PWD":/t:ro debian:13 sleep 3000 >/dev/null 2>&1
docker run -d --name web1 --hostname web1.example.com --network lab --network-alias web1.example.com -v "$PWD":/t:ro debian:13 sleep 3000 >/dev/null 2>&1
( timeout 300 docker exec web1 bash /t/cli.sh > cli.log 2>&1 ) & timeout 300 docker exec backup bash /t/srv.sh; wait; cat cli.log
B() { timeout "${T:-90}" docker exec -i backup bash -c "export LC_ALL=C.UTF-8; $1" 2>&1; }
W() { timeout "${T:-90}" docker exec -i web1 bash -c "export LC_ALL=C.UTF-8; $1" 2>&1; }
CON() { printf '%s\nwait\nmessages\nquit\n' "$1" | timeout 100 docker exec -i backup bconsole 2>&1 | grep -vE '^(Connecting|1000 OK|Enter a period|You have no|quit|wait|messages)' ; }
echo "=== wire up"
CPW=$(openssl rand -hex 24)
sed "s/@CLIENTPW@/$CPW/" web1.conf > w.conf; docker cp w.conf backup:/tmp/web1.conf; 
B 'install -d -m 755 /etc/bacula/conf.d; install -o root -g bacula -m 640 /tmp/web1.conf /etc/bacula/conf.d/web1.conf; echo "@/etc/bacula/conf.d/web1.conf" >> /etc/bacula/bacula-dir.conf; bacula-dir -t -c /etc/bacula/bacula-dir.conf && echo dir config ok'
B 'for s in bacula-sd bacula-fd bacula-director; do service $s start; done; sleep 2; ps ax | grep "[b]acula" | cut -c1-120'
echo "=== trap 1: client as installed (127.0.0.1)"; W 'service bacula-fd start'; sleep 1
T=40 CON 'status client=web1-fd' | tail -6
echo "=== trap 2: address open, other password"; W 'sed -i "s/^\( *FDAddress\).*/\1 = 0.0.0.0/" /etc/bacula/bacula-fd.conf; service bacula-fd restart'; sleep 1
CON 'status client=web1-fd' | tail -6
echo "=== client right"; docker exec web1 python3 -V 2>&1 | head -1
W "sed -i '0,/Name = .*-dir/s//Name = backup.example.com-dir/; 0,/Password = .*/s//Password = \"$CPW\"/; s/^\( *Name = \).*-fd/\1web1-fd/; s/director = .*-dir/director = backup.example.com-dir/' /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf && echo fd ok; service bacula-fd restart"; sleep 1
CON 'status client=web1-fd' | tail -12
echo "=== trap 3: storage as installed"; T=60; ( printf 'run job=web1 level=Full yes\n'; sleep 25; printf 'messages\nstatus dir\ncancel all yes\nquit\n' ) | timeout 60 docker exec -i backup bconsole 2>&1 | tail -45
echo "=== storage right"; T=90
B 'install -d -o bacula -g tape -m 750 /srv/bacula; sed -i "s#/nonexistent/path/to/file/archive/dir#/srv/bacula#; s/^\( *SDAddress\).*/\1 = 0.0.0.0/" /etc/bacula/bacula-sd.conf; grep -nE "Address *=" /etc/bacula/bacula-dir.conf; sed -i "s/^\( *Address *= *\)\(127.0.0.1\|localhost\)\(.*\)/\1backup.example.com\3/" /etc/bacula/bacula-dir.conf; grep -nE "Address *=" /etc/bacula/bacula-dir.conf; bacula-sd -t -c /etc/bacula/bacula-sd.conf; bacula-dir -t -c /etc/bacula/bacula-dir.conf; service bacula-sd restart; service bacula-director restart'; sleep 3
CON 'run job=web1 level=Full yes'
CON 'run job=web1-noacc level=Full yes' | grep -E 'Termination|Files Written'
W 'cd /var/www/site; echo "v2 index" > index.html; mv uploads/before.txt "uploads/بعد التغيير.txt"; mkdir -p /tmp/gone; mv uploads/deleted.txt /tmp/gone/; mv /root/stage/archive /var/www/site/old/archive; stat -c "%n | mtime %y | ctime %z" "/var/www/site/old/archive/تقرير 2019.txt"; ls -lR /var/www/site'; sleep 65
CON 'run job=web1 level=Incremental yes' | grep -E 'Level|Termination|Files Written|SD Bytes|Accurate|TLS|Encryption'
CON 'run job=web1-noacc level=Incremental yes' | grep -E 'Level|Termination|Files Written|SD Bytes'
CON 'list jobs'
echo "=== restore both"
CON 'restore client=web1-fd restoreclient=web1-fd where=/restore/acc jobid=3 current select all done yes' | tail -5
CON 'list jobs' | tail -8
for j in web1 web1-noacc; do
  IDS=$(B "sqlite3 /var/lib/bacula/bacula.db \"select group_concat(JobId) from Job where Name='$j' and Type='B' and JobStatus='T'\"" | tr -d '\r\n'); echo "$j jobs $IDS"
  CON "restore client=web1-fd restoreclient=web1-fd where=/restore/$j jobid=$IDS all done yes" | grep -E 'Files Restored|Termination|ERR|rror' 
  W "diff -r --no-dereference /var/www /restore/$j/var/www && echo '$j: same content'; cd /var/www && find . -printf '%p %m %u:%g %TY-%Tm-%Td\n' | sort > /tmp/a; cd /restore/$j/var/www && find . -printf '%p %m %u:%g %TY-%Tm-%Td\n' | sort > /tmp/b; diff /tmp/a /tmp/b && echo '$j: same modes, owners, dates'"
done
echo "=== database"; W 'ls -l /restore/web1/var/backups/db; mariadb -e "drop database shop"; mariadb < /restore/web1/var/backups/db/shop.sql; mariadb -e "select * from shop.t"'
echo "=== volumes"; B 'ls -l /srv/bacula'; CON 'list volumes pool=web1'
echo "=== before script fails"; W 'chmod 644 /usr/local/sbin/db-dump.sh'; CON 'run job=web1 level=Incremental yes' | grep -vE '^ +(Build|JobId|Job|Client|FileSet|Pool|Catalog|Storage|Scheduled|Start|End|Elapsed|Priority)' | head -14; W 'chmod 755 /usr/local/sbin/db-dump.sh'
echo "=== restore on the other machine"; CON "restore client=web1-fd restoreclient=backup.example.com-fd where=/restore/other jobid=1 all done yes" | grep -E 'Files Restored|Termination|rror'; B 'find /restore/other/var/www | head; ls -ln /restore/other/var/www/site | head -5'
true
