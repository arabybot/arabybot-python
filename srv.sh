export DEBIAN_FRONTEND=noninteractive LC_ALL=C.UTF-8
apt-get update -qq >/dev/null 2>&1
apt-get install -y -qq bacula-director bacula-director-sqlite3 bacula-sd bacula-console bacula-fd sqlite3 procps >/tmp/apt.log 2>&1; echo "install exit $?"
dpkg -l | grep -i bacula | awk '{print $2,$3}' | tr '\n' ';'; echo
