mkdir -p ../out
docker network create lab >/dev/null
docker run -d --name backup --hostname backup.example.com --network lab --network-alias backup.example.com -v "$PWD":/t:ro debian:13 sleep 3000 >/dev/null 2>&1
docker run -d --name web1 --hostname web1.example.com --network lab --network-alias web1.example.com -v "$PWD":/t:ro debian:13 sleep 3000 >/dev/null 2>&1
( timeout 300 docker exec web1 bash /t/cli.sh > cli.log 2>&1 ) & timeout 300 docker exec backup bash /t/srv.sh; wait; cat cli.log
B() { timeout "${T:-60}" docker exec -i backup bash -c "export LC_ALL=C.UTF-8; $1" 2>&1; }
W() { timeout "${T:-60}" docker exec -i web1 bash -c "export LC_ALL=C.UTF-8; $1" 2>&1; }
CON() { printf '%s\nwait\nmessages\nquit\n' "$1" | timeout "${T:-60}" docker exec -i backup bconsole 2>&1 | grep -vE '^(Connecting|1000 OK|Enter a period|You have|quit|wait|messages)' ; }
rd() { B "pkill -x bacula-$1; for i in 1 2 3 4 5 6 7 8; do pgrep -x bacula-$1 >/dev/null || break; sleep 1; done; bacula-$1 $2 -c /etc/bacula/bacula-$1.conf; sleep 1; pgrep -x bacula-$1 >/dev/null && echo $1 up"; }
rw() { W 'pkill -x bacula-fd; for i in 1 2 3 4 5 6 7 8; do pgrep -x bacula-fd >/dev/null || break; sleep 1; done; bacula-fd -c /etc/bacula/bacula-fd.conf; sleep 1; pgrep -x bacula-fd >/dev/null && echo client up'; }
CPW=$(openssl rand -hex 24)
sed "s/@CLIENTPW@/$CPW/" web1.conf > w.conf; docker cp w.conf backup:/tmp/web1.conf >/dev/null
B 'install -d -m 755 /etc/bacula/conf.d; install -o root -g bacula -m 640 /tmp/web1.conf /etc/bacula/conf.d/web1.conf; echo "@/etc/bacula/conf.d/web1.conf" >> /etc/bacula/bacula-dir.conf
install -d -o bacula -g tape -m 750 /srv/bacula; sed -i "s#/nonexistent/path/to/file/archive/dir#/srv/bacula#; s/^\( *SDAddress\).*/\1 = 0.0.0.0/" /etc/bacula/bacula-sd.conf
sed -i "/Use a fully qualified name/s/localhost/backup.example.com/; s#/nonexistent/path/to/file/archive/dir#/srv/bacula#" /etc/bacula/bacula-dir.conf
for d in dir sd fd; do bacula-$d -t -c /etc/bacula/bacula-$d.conf && echo $d config ok; done; mkdir -p /run/bacula /var/log/bacula; chown bacula: /run/bacula /var/log/bacula'
rd sd "-u bacula -g tape"; rd fd ""; rd dir "-u bacula -g bacula"
echo "=== trap 2: address open, other password"; W 'mkdir -p /run/bacula; sed -i "s/^\( *FDAddress\).*/\1 = 0.0.0.0/" /etc/bacula/bacula-fd.conf'; rw; T=40 CON 'status client=web1-fd' | tail -5
W "sed -i '0,/Name = .*-dir/s//Name = backup.example.com-dir/; 0,/Password = .*/s//Password = \"$CPW\"/; s/^\( *Name = \).*-fd/\1web1-fd/; s/director = .*-dir/director = backup.example.com-dir/' /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf && echo fd ok"; rw
echo "=== first full"; CON 'run job=web1 level=Full yes'
CON 'run job=web1-noacc level=Full yes' | grep -E 'Termination|Files Written'
CON 'run job=plain level=Full yes' | grep -E 'Termination|Files Written'
sleep 2; W 'cd /var/www/site; echo "v2 index" > index.html; mv uploads/before.txt "uploads/بعد التغيير.txt"; mkdir -p /tmp/gone; mv uploads/deleted.txt /tmp/gone/; mv /root/stage/archive /var/www/site/old/archive; stat -c "%n | mtime %y | ctime %z" "/var/www/site/old/archive/تقرير 2019.txt"'; sleep 2
CON 'run job=web1 level=Incremental yes' | grep -E 'Level|Termination|Files Written|SD Bytes|Accurate|TLS|Encryption|rror'
CON 'run job=web1-noacc level=Incremental yes' | grep -E 'Level|Termination|Files Written|SD Bytes|rror'
CON 'list jobs'
for j in web1 web1-noacc; do
  IDS=$(B "sqlite3 /var/lib/bacula/bacula.db \"select group_concat(JobId) from Job where Name='$j' and Type='B' and JobStatus='T'\"" | tr -d '\r\n'); echo "=== $j jobs $IDS"
  CON "restore client=web1-fd restoreclient=web1-fd where=/restore/$j jobid=$IDS all done yes" | grep -E 'Files Restored|Termination|rror' 
  W "diff -r --no-dereference /var/www /restore/$j/var/www && echo '$j: same content'; cd /var/www && find . -printf '%p %m %u:%g %TY-%Tm-%Td\n' | sort > /tmp/a; cd /restore/$j/var/www && find . -printf '%p %m %u:%g %TY-%Tm-%Td\n' | sort > /tmp/b; diff /tmp/a /tmp/b && echo '$j: same modes, owners, dates'"
done
echo "=== restore current, no job numbers"; CON 'restore client=web1-fd fileset=web1-files restoreclient=web1-fd where=/restore/cur select current all done yes' | tail -30
echo "=== one arabic file"; W 'echo spoiled > "/var/www/site/uploads/فاتورة يناير.txt"'; CON 'restore client=web1-fd restoreclient=web1-fd where=/ file="/var/www/site/uploads/فاتورة يناير.txt" yes' | tail -22; W 'cat "/var/www/site/uploads/فاتورة يناير.txt"'
echo "=== database"; W 'ls -l /restore/web1/var/backups/db; mariadb -e "drop database shop"; mariadb < /restore/web1/var/backups/db/shop.sql; mariadb -e "select * from shop.t"'
echo "=== volumes"; B 'ls -l /srv/bacula'; CON 'list volumes pool=web1'
echo "=== before script fails"; W 'chmod 644 /usr/local/sbin/db-dump.sh'; CON 'run job=web1 level=Incremental yes' | grep -vE '^ +(Build|JobId|Job|Client|FileSet|Pool|Catalog|Storage|Scheduled|Start|End|Elapsed|Priority)' | head -12; W 'chmod 755 /usr/local/sbin/db-dump.sh'
echo "=== catalog job"; CON 'run job=BackupCatalog level=Full yes' | grep -E 'Files Written|Termination|rror|Volume name'
echo "=== encryption"
W 'cd /etc/bacula; umask 077; for k in web1-fd master; do openssl req -new -x509 -newkey rsa:3072 -nodes -days 7300 -subj "/CN=$k" -keyout $k.key -out $k.cert 2>/dev/null; done; cat web1-fd.key web1-fd.cert > web1-fd.pem; cat master.key master.cert > /tmp/master.pem; sed -i "s/^\( *\)FDAddress.*/&\n  PKI Signatures = yes\n  PKI Encryption = yes\n  PKI Keypair = \"\/etc\/bacula\/web1-fd.pem\"\n  PKI Master Key = \"\/etc\/bacula\/master.cert\"\n  PKI Cipher = AES256/" bacula-fd.conf; bacula-fd -t -c bacula-fd.conf && echo fd ok'; rw
CON 'run job=enc level=Full yes' | grep -E 'Files Written|Termination|Encryption|rror'
B 'cd /srv/bacula; ls; for v in plain-* enc-*; do echo "$v content $(grep -ac PLAINMARKER-7731 $v) name $(grep -ac index.html $v)"; done'
EID=$(B "sqlite3 /var/lib/bacula/bacula.db \"select max(JobId) from Job where Name='enc'\"" | tr -d '\r\n')
echo "-- on its own machine"; CON "restore client=web1-fd restoreclient=web1-fd where=/restore/enc jobid=$EID all done yes" | grep -E 'Files Restored|Termination|rror'; W 'cat /restore/enc/var/www/site/index.html'
echo "-- on another machine, no key"; CON "restore client=web1-fd restoreclient=backup.example.com-fd where=/restore/enc1 jobid=$EID all done yes" | grep -vE '^ +' | tail -12; B 'ls -l /restore/enc1/var/www/site; head -c 60 /restore/enc1/var/www/site/index.html | od -c | head -3'
echo "-- on another machine, master key"; docker cp web1:/tmp/master.pem m.pem >/dev/null; docker cp m.pem backup:/etc/bacula/master.pem >/dev/null; B 'chmod 600 /etc/bacula/master.pem; sed -i "s/^\( *\)FDAddress.*/&\n  PKI Signatures = yes\n  PKI Encryption = yes\n  PKI Keypair = \"\/etc\/bacula\/master.pem\"/" /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf && echo ok'; rd fd ""
CON "restore client=web1-fd restoreclient=backup.example.com-fd where=/restore/enc2 jobid=$EID all done yes" | grep -E 'Files Restored|Termination|rror'; B 'cat /restore/enc2/var/www/site/index.html'
echo "=== pool full"; CON 'run job=tiny yes' | grep -E 'Termination'; ( printf 'run job=tiny yes\n'; sleep 12; printf 'messages\nstatus dir running\ncancel all yes\nquit\n' ) | timeout 40 docker exec -i backup bconsole 2>&1 | grep -vE '^(Connecting|1000)' | tail -40
echo "=== no catalogue"; B 'pkill -x bacula-dir; ls -l /var/lib/bacula/*.bsr; grep -E "^(Volume|VolSession)" /var/lib/bacula/web1.bsr; mkdir -p /restore/nocat; bextract -c /etc/bacula/bacula-sd.conf -b /var/lib/bacula/web1.bsr FileChgr1-Dev1 /restore/nocat | tail -8; find /restore/nocat/var/www | head -12; cat /restore/nocat/var/www/site/index.html'
true
