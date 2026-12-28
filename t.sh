mkdir -p ../out
sudo apt-get update -qq >/dev/null 2>&1; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq bind9-utils bind9-dnsutils pdns-server pdns-backend-sqlite3 sqlite3 >/dev/null 2>&1
python3 -m venv v; . v/bin/activate; pip -q install apache-libcloud dns-zone-check dnspython 2>&1 | tail -2; pip list 2>/dev/null | grep -iE 'libcloud|zone|dnspython'
sudo systemctl stop pdns 2>/dev/null; mkdir -p p; S=$(ls /usr/share/doc/pdns-backend-sqlite3/schema.sqlite3.sql* /usr/share/pdns-backend-sqlite3/schema/* 2>/dev/null | head -1); (zcat -f "$S") | sqlite3 p/db.sqlite3
printf 'launch=gsqlite3\ngsqlite3-database=%s\nlocal-address=127.0.0.1\nlocal-port=5300\napi=yes\napi-key=testkey\nwebserver=yes\nwebserver-port=8081\nsocket-dir=%s\n' "$PWD/p/db.sqlite3" "$PWD/p" > p/pdns.conf
/usr/sbin/pdns_server --config-dir="$PWD/p" --guardian=no --daemon=no > ../out/pdns.log 2>&1 &
python fake.py & sleep 4
python test.py 2>&1
echo "===== the commands of the guide"
cp dns_backup.py $HOME/dns_backup.py
python3 - <<'P'
import os
p=os.path.expanduser('~/dns_backup.py'); s=open(p).read(); a='(Provider.DIGITAL_OCEAN, os.environ.get("DIGITALOCEAN_TOKEN"), {}),\n'; assert a in s
s=s.replace(a,a+'    (Provider.POWERDNS, os.environ.get("POWERDNS_KEY"), {"host": "127.0.0.1", "port": 8081, "secure": False, "api_version": "v1"}),\n'); open(p,'w').write(s)
P
deactivate; cd $HOME
python3 -m venv ~/dns-tool && ~/dns-tool/bin/pip install -q apache-libcloud; ~/dns-tool/bin/python -c 'import libcloud;print(libcloud.__version__)'
umask 077; echo "export POWERDNS_KEY='testkey'" > ~/.dns-backup.env; chmod 600 ~/.dns-backup.env; ls -l ~/.dns-backup.env
C='. "$HOME/.dns-backup.env" && "$HOME/dns-tool/bin/python" "$HOME/dns_backup.py"'
echo "-- first"; env -i HOME=$HOME /bin/sh -c "$C"; echo "exit $?"; echo "-- second"; env -i HOME=$HOME /bin/sh -c "$C"; echo "exit $?"; ls -la ~/dns-backup
echo "-- wrong key"; env -i HOME=$HOME CLOUDFLARE_TOKEN=0123456789abcdef0123456789abcdef01234567 "$HOME/dns-tool/bin/python" "$HOME/dns_backup.py" 2>&1 | tail -2
( printf '$ORIGIN example.org.\n$TTL 3600\n@ IN SOA ns1.example.org. hostmaster.example.org. 2026122801 7200 3600 1209600 3600\n'; cat ~/dns-backup/example.org.zone ) > check.zone; /usr/bin/named-checkzone example.org check.zone || named-checkzone example.org check.zone; echo "exit $?"
true
