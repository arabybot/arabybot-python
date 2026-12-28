freebsd-version -ku; uname -r; chmod 755 990.whatsapp; python3 tests/test.py 2>&1 | tail -n 90
echo "== beside periodic itself, with a real look at this machine"
mkdir -p /usr/local/etc/periodic/daily; install -m 755 990.whatsapp /usr/local/etc/periodic/daily/
install -m 600 /dev/null /usr/local/etc/arabybot.key; echo abk_test > /usr/local/etc/arabybot.key
cat >> /etc/periodic.conf <<'C'
daily_whatsapp_enable="YES"
daily_whatsapp_to="201001234567"
daily_whatsapp_api="http://127.0.0.1:9/api/v1"
daily_whatsapp_full="2"
daily_output="/tmp/daily"
C
pkg audit -Fq; echo "audit $?"; pkg audit -q "FreeBSD-$(freebsd-version -u | sed 's/-RELEASE-p/_/; s/-RELEASE//')"; echo "base $?"; df -lP
periodic /usr/local/etc/periodic/daily; head -40 /tmp/daily
grep -n "pkg-audit\|pkg_audit" /etc/defaults/periodic.conf /usr/local/etc/periodic/security/* 2>/dev/null | head -5
