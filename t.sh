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
echo "=== wrong password"; W 'mkdir -p /run/bacula; sed -i "s/^\( *FDAddress\).*/\1 = 0.0.0.0/" /etc/bacula/bacula-fd.conf'; rw
( printf 'status client=web1-fd\n'; sleep 30; printf 'messages\nquit\n' ) | timeout 45 docker exec -i backup bconsole 2>&1 | tail -8
W "sed -i '0,/Name = .*-dir/s//Name = backup.example.com-dir/; 0,/Password = .*/s//Password = \"$CPW\"/; s/^\( *Name = \).*-fd/\1web1-fd/; s/director = .*-dir/director = backup.example.com-dir/' /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf && echo fd ok"; rw
echo "=== first full"; CON 'run job=web1 level=Full yes' | grep -E 'Termination|Files Written|Encryption'
CON 'run job=plain level=Full yes' | grep -E 'Termination|Files Written|Encryption'
echo "=== dump script that fails (exit 2)"; W 'cp -p /usr/local/sbin/db-dump.sh /root/dd; sed -i "s/--databases shop/--databases nosuchdb/" /usr/local/sbin/db-dump.sh; /usr/local/sbin/db-dump.sh; echo "exit $?"'; CON 'run job=web1 level=Incremental yes' | grep -E 'rror|Termination|Files Written|ClientRun|Fatal' ; W 'cp -p /root/dd /usr/local/sbin/db-dump.sh; ls -l /var/backups/db'
echo "=== encryption"; W 'command -v openssl; cd /etc/bacula; umask 077; for k in web1-fd master; do openssl req -new -x509 -newkey rsa:3072 -nodes -days 7300 -subj "/CN=$k" -keyout $k.key -out $k.cert 2>/dev/null; done; cat web1-fd.key web1-fd.cert > web1-fd.pem; cat master.key master.cert > /tmp/master.pem; ls -l /etc/bacula; sed -i "s/^\( *\)FDAddress.*/&\n  PKI Signatures = yes\n  PKI Encryption = yes\n  PKI Keypair = \"\/etc\/bacula\/web1-fd.pem\"\n  PKI Master Key = \"\/etc\/bacula\/master.cert\"\n  PKI Cipher = AES256/" bacula-fd.conf; bacula-fd -t -c bacula-fd.conf && echo fd ok'; rw
CON 'run job=enc level=Full yes' | grep -E 'Files Written|Termination|Encryption|rror'
B 'cd /srv/bacula; ls; for v in plain-* enc-*; do echo "$v content $(grep -ac PLAINMARKER-7731 $v) name $(grep -ac index.html $v)"; done'
EID=$(B "sqlite3 /var/lib/bacula/bacula.db \"select max(JobId) from Job where Name='enc'\"" | tr -d '\r\n')
echo "-- on its own machine"; CON "restore client=web1-fd restoreclient=web1-fd where=/restore/enc jobid=$EID all done yes" | grep -E 'Files Restored|Termination|rror'; W 'cat /restore/enc/var/www/site/index.html; diff -r --no-dereference /var/www/site /restore/enc/var/www/site && echo same'
echo "-- on another machine, no key"; CON "restore client=web1-fd restoreclient=backup.example.com-fd where=/restore/enc1 jobid=$EID all done yes" | grep -E 'Files Restored|Termination|rror' | head -8; B 'ls -l /restore/enc1/var/www/site; head -c 60 /restore/enc1/var/www/site/index.html | od -c | head -3'
echo "-- on another machine, master key"; docker cp web1:/tmp/master.pem m.pem >/dev/null; docker cp m.pem backup:/etc/bacula/master.pem >/dev/null; B 'chown root:root /etc/bacula/master.pem; chmod 600 /etc/bacula/master.pem; sed -i "s/^\( *\)FDAddress.*/&\n  PKI Signatures = yes\n  PKI Encryption = yes\n  PKI Keypair = \"\/etc\/bacula\/master.pem\"/" /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf && echo ok'; rd fd ""
CON "restore client=web1-fd restoreclient=backup.example.com-fd where=/restore/enc2 jobid=$EID all done yes" | grep -E 'Files Restored|Termination|rror'; B 'cat /restore/enc2/var/www/site/index.html'
echo "=== pool full"; CON 'run job=tiny yes' | grep -E 'Termination'
( printf 'run job=tiny yes\n'; sleep 15; printf 'messages\nstatus dir running\n'; sleep 2; printf 'cancel all yes\nquit\n' ) | timeout 60 docker exec -i backup bconsole 2>&1 | grep -vE '^(Connecting|1000)' | tail -45
echo "=== estimate"; CON 'estimate job=web1 level=Incremental accurate=yes' | tail -5
echo "=== catalogue rebuilt from the volumes"; B 'pkill -x bacula-dir; sleep 1; cd /var/lib/bacula; mv bacula.db old.db; ls /usr/share/dbconfig-common/data/bacula-director-sqlite3/install/ 2>/dev/null; dpkg -L bacula-director-sqlite3 bacula-common-sqlite3 | grep -iE "make|sql" | head'
true
