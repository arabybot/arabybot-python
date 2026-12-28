mkdir -p ../out
# every block of the guide, in order, exactly as printed
python3 - <<'P'
import re
s=open('en.md',encoding='utf8').read()
for i,m in enumerate(re.finditer(r'^```(\w*)\n(.*?)^```$',s,re.S|re.M),1):
    open(f'b{i:02d}.txt','w',encoding='utf8').write(m[2]); print(i,m[1] or '-',m[2].split('\n')[0][:80])
P
cat > Dockerfile <<'D'
FROM debian:13
RUN apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq systemd systemd-sysv dbus sudo procps openssl sqlite3 >/dev/null 2>&1
RUN printf '#!/bin/sh\nexit 0\n' > /usr/sbin/policy-rc.d
CMD ["/sbin/init"]
D
docker build -q -t sysd .
docker network create lab >/dev/null
for h in backup web1; do docker run -d --name $h --hostname $h.example.com --network lab --network-alias $h.example.com --privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw --tmpfs /run --tmpfs /run/lock -v "$PWD":/t:ro sysd >/dev/null; done
sleep 8
on() { timeout "${T:-120}" docker exec -i -e DEBIAN_FRONTEND=noninteractive -e LC_ALL=C.UTF-8 $1 bash -c "$2" 2>&1; }
blk() { echo "--- block $2 on $1"; timeout "${T:-240}" docker exec -i -e DEBIAN_FRONTEND=noninteractive -e LC_ALL=C.UTF-8 $1 bash /dev/stdin < b$2.txt 2>&1 | tail -${3:-6}; }
CON() { ( cat "$1"; echo quit ) | timeout "${T:-90}" docker exec -i backup bconsole 2>&1; }
on backup 'systemctl is-system-running; hostname -f'; on web1 'apt-get update -qq; apt-get install -y -qq mariadb-server >/dev/null 2>&1; systemctl is-active mariadb; mariadb -e "create database shop; create table shop.t(id int, name varchar(40)) default charset utf8mb4; insert into shop.t values(1,\"قميص أزرق\")"; mkdir -p /var/www/site/uploads; cd /var/www/site; echo v1 PLAINMARKER-7731 > index.html; echo x > "uploads/فاتورة يناير.txt"; chown -R www-data: /var/www/site'
on backup 'apt-get update -qq'
sed -i 's/apt install /apt-get install -y -qq /' b01.txt b02.txt
blk backup 01 3; blk web1 02 3
on backup 'systemctl is-active bacula-director bacula-sd bacula-fd; grep -n nonexistent /etc/bacula/*.conf; grep -n -B1 -A1 "fully qualified" /etc/bacula/bacula-dir.conf'
blk backup 03; blk backup 04; on backup 'grep -n "fully qualified" /etc/bacula/bacula-dir.conf; grep -nE "SDAddress|Archive Device" /etc/bacula/bacula-sd.conf'
echo "--- before step 3"
blk web1 05 | sed -E 's/(Password = ").*"/\1***"/'
docker exec -i web1 bash -c 'cat > /usr/local/sbin/db-dump.sh; chmod 755 /usr/local/sbin/db-dump.sh' < b06.txt
PW=$(docker exec web1 grep -m1 Password /etc/bacula/bacula-fd.conf | sed 's/.*"\(.*\)".*/\1/')
on backup 'install -d /etc/bacula/conf.d'; sed "s/the password from step 3/$PW/" b07.txt | docker exec -i backup bash -c 'cat > /etc/bacula/conf.d/web1.conf'
blk backup 08 12; on backup 'sleep 2; systemctl is-active bacula-director bacula-sd'
echo "--- block 09 console"; CON b09.txt | grep -E 'Termination|TLS|FD Files|rror|Encryption'
echo "--- block 10 console"; CON b10.txt | grep -E 'Termination|Files Restored|rror'
blk web1 11; on web1 'diff -r /var/www /restore/var/www && echo SAME; ls -l /restore/var/backups/db; grep -c "قميص" /restore/var/backups/db/all.sql'
echo "--- block 12 console"; on web1 'echo spoiled > /var/www/site/index.html'; ( cat b12.txt; echo wait; echo messages ) > c12; CON c12 | grep -E 'Termination|Files Restored|rror'; on web1 'cat /var/www/site/index.html; stat -c "%U %a" /var/www/site/index.html'
echo "--- block 15 before encryption"; blk backup 15 6; on backup "find /restore -type f | grep -v /etc/ | head; cat /restore/var/www/site/index.html; mv /restore /restore.plain"
blk web1 13; on web1 'ls -l /etc/bacula'
docker exec -i web1 bash -c 'cat > /tmp/pki; sed -i "/^ *FDAddress/r /tmp/pki" /etc/bacula/bacula-fd.conf; bacula-fd -t -c /etc/bacula/bacula-fd.conf; systemctl restart bacula-fd; sleep 2; systemctl is-active bacula-fd' < b14.txt
( echo 'run job=web1 level=Full yes'; echo wait; echo messages ) > cf; CON cf | grep -E 'Termination|TLS|FD Files|rror|Encryption'
on backup 'cd /srv/bacula; ls -l; grep -ac PLAINMARKER-7731 *'
on web1 'mkdir -p /r2'; ( echo 'restore client=web1-fd fileset=web1-files restoreclient=web1-fd where=/r2 select current all done yes'; echo wait; echo messages ) > c2; CON c2 | grep -E 'Termination|Files Restored|rror'; on web1 'diff -r /var/www /r2/var/www && echo SAME'
echo "--- block 15 (needs the key? volumes hold one plain and one encrypted full)"; blk backup 15 12; on backup 'ls -lR /restore | head -30'; on backup "grep -rac PLAINMARKER-7731 /restore/var/www/site/index.html; head -c 80 /restore/var/www/site/index.html | od -c | head -4"
echo "--- pool full: raise Maximum Volumes, restart, update"; on backup 'sed -i "s/Maximum Volumes = 60/Maximum Volumes = 1/; s/Maximum Volume Bytes = 10G/Maximum Volume Bytes = 10G\n  Maximum Volume Jobs = 1/" /etc/bacula/conf.d/web1.conf; systemctl restart bacula-director; sleep 2'
( printf 'update pool=web1\nupdate volume=web1-0001 volstatus=Used\nrun job=web1 level=Full yes\n'; sleep 15; printf 'status dir running\nquit\n' ) | timeout 60 docker exec -i backup bconsole 2>&1 | grep -E 'waiting|updated|New Volume|rror|Pool'
on backup 'sed -i "s/Maximum Volumes = 1$/Maximum Volumes = 5/" /etc/bacula/conf.d/web1.conf; printf "reload\nupdate pool=web1\nquit\n" | bconsole | tail -4'
( sleep 70; printf 'status dir running\nmessages\nquit\n' ) | timeout 90 docker exec -i backup bconsole 2>&1 | grep -E 'waiting|Termination|No Jobs|Volume "|rror' | tail; on backup 'ls -l /srv/bacula; sqlite3 /var/lib/bacula/bacula.db "select JobId,Name,Level,JobStatus from Job; select Name,MaxVols,NumVols from Pool"'
echo "--- after a director restart only"; on backup 'journalctl -u bacula-director --no-pager | tail -4'
true
