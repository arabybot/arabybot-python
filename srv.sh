export DEBIAN_FRONTEND=noninteractive LC_ALL=C.UTF-8
apt-get update -qq >/dev/null 2>&1
apt-get install -y -qq bacula-director-sqlite3 bacula-sd bacula-console bacula-fd sqlite3 procps file >/tmp/apt.log 2>&1; echo "install exit $?"; tail -3 /tmp/apt.log
dpkg -l | grep -i bacula | awk '{print $2,$3}'
ls -la /etc/bacula /var/lib/bacula /etc/bacula/common_default_passwords 2>&1 | sed 's/^/  /'
sed -E 's/(Password *= *)"[^"]*"/\1"***"/; s/^(.*PASSWD=).*/\1***/' /etc/bacula/bacula-dir.conf | grep -vE '^\s*#|^\s*$'
echo ==== SD; sed -E 's/(Password *= *)"[^"]*"/\1"***"/' /etc/bacula/bacula-sd.conf | grep -vE '^\s*#|^\s*$'
echo ==== FD; sed -E 's/(Password *= *)"[^"]*"/\1"***"/' /etc/bacula/bacula-fd.conf | grep -vE '^\s*#|^\s*$'
echo ==== CONSOLE; sed -E 's/(Password *= *)"[^"]*"/\1"***"/' /etc/bacula/bconsole.conf
for d in dir sd fd; do bacula-$d -t -c /etc/bacula/bacula-$d.conf && echo "$d config ok"; done
ls /etc/init.d | grep bacula; ls /lib/systemd/system | grep bacula; cat /lib/systemd/system/bacula-director.service
id bacula; for s in bacula-sd bacula-fd bacula-director; do service $s start; done; sleep 3; ps aux | grep '[b]acula'
printf 'status dir\nquit\n' | bconsole
