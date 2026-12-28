mkdir -p ../out
sudo apt-get update -qq >/dev/null 2>&1; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq bind9-utils bind9-dnsutils pdns-server pdns-backend-sqlite3 sqlite3 >/dev/null 2>&1
python3 -m venv v; . v/bin/activate; git clone -q --depth 1 https://github.com/apache/libcloud ../lctrunk; git -C ../lctrunk log -1 --format="%H %cI %s"; pip -q install ../lctrunk dns-zone-check dnspython 2>&1 | tail -2; pip list 2>/dev/null | grep -iE 'libcloud|zone|dnspython'
sudo systemctl stop pdns 2>/dev/null; mkdir -p p; S=$(ls /usr/share/doc/pdns-backend-sqlite3/schema.sqlite3.sql* /usr/share/pdns-backend-sqlite3/schema/* 2>/dev/null | head -1); (zcat -f "$S") | sqlite3 p/db.sqlite3
printf 'launch=gsqlite3\ngsqlite3-database=%s\nlocal-address=127.0.0.1\nlocal-port=5300\napi=yes\napi-key=testkey\nwebserver=yes\nwebserver-port=8081\nsocket-dir=%s\n' "$PWD/p/db.sqlite3" "$PWD/p" > p/pdns.conf
/usr/sbin/pdns_server --config-dir="$PWD/p" --guardian=no --daemon=no > ../out/pdns.log 2>&1 &
python fake.py & sleep 4
python test.py 2>&1
true
