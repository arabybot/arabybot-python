# runs inside a container: installs Squid and htpasswd, tries the wiki's commands, then the corrected ones
P=Mona-2026-proxy
if command -v apk >/dev/null; then apk add -q squid apache2-utils curl >/dev/null 2>&1; elif command -v apt-get >/dev/null; then export DEBIAN_FRONTEND=noninteractive; apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y squid apache2-utils curl >/dev/null 2>&1; else dnf -q -y install squid httpd-tools curl >/dev/null 2>&1; fi
. /etc/os-release; echo "######## $PRETTY_NAME | $(squid -v | head -1)"; H=$(find / -name basic_ncsa_auth -type f 2>/dev/null | head -1); echo "helper: $H"; command -v htpasswd >/dev/null || echo "NO htpasswd"
htpasswd 2>&1 | grep -iE 'default|-[cnbmBsD2 5] ' | cut -c1-110
mkdir -p /etc/squid; F=/etc/squid/passwords
echo "--- as the page says now"; htpasswd -c -nbm $F username password 2>&1 | head -2; ls $F 2>&1; touch $F; htpasswd -nbm $F username password 2>&1 | head -2; echo "file after 'add':"; cat $F; htpasswd -D -nbm $F username password 2>&1 | head -2; rm -f $F
echo "--- corrected"; htpasswd -cbm $F first $P; echo "exit $?"; htpasswd -bm $F second $P; echo "exit $?"; cut -c1-20 $F; htpasswd -D $F first; echo "exit $?"; cut -c1-20 $F
echo "--- prompt instead of a password on the command line"; printf '%s\n' "$P" | htpasswd -im $F third; echo "exit $?"
htpasswd -bB $F bcry $P 2>&1; htpasswd -bs $F sha1 $P 2>&1; htpasswd -bd $F des $P 2>&1 | tail -1; htpasswd -b2 $F sha256 $P 2>&1 | head -1; htpasswd -b5 $F sha512 $P 2>&1 | head -1; cat /w/ours.txt >> $F
echo "--- the helper"; cut -d: -f1 $F | while read u; do echo "$(printf '%s %s\n' $u $P | $H $F) | $u | $(grep "^$u:" $F | cut -d: -f2 | cut -c1-10) | wrong password: $(printf '%s wrongpass1\n' $u | $H $F)"; done
echo "--- a real request through Squid"; cat > /tmp/sq.conf <<C
auth_param basic program $H $F
auth_param basic children 5
auth_param basic credentialsttl 1 minute
acl auth proxy_auth REQUIRED
http_access deny !auth
http_access allow auth
http_access deny all
http_port 3128
cache deny all
access_log none
cache_log /tmp/cache.log
pid_filename /tmp/squid.pid
coredump_dir /tmp
C
chmod 644 $F; chmod 1777 /tmp; squid -k parse -f /tmp/sq.conf 2>&1 | grep -iE 'error|fatal|warn' | head -3; squid -f /tmp/sq.conf; sleep 6
for u in second third bcry sha1 t_bcrypt t_apr1 t_sha; do echo "$u: $(curl -s -m 20 -o /dev/null -w '%{http_code}' -x http://127.0.0.1:3128 -U $u:$P http://example.com/) | wrong: $(curl -s -m 20 -o /dev/null -w '%{http_code}' -x http://127.0.0.1:3128 -U $u:nope http://example.com/)"; done
echo "no login: $(curl -s -m 20 -o /dev/null -w '%{http_code}' -x http://127.0.0.1:3128 http://example.com/)"
grep -iE 'fatal|error' /tmp/cache.log | head -3
