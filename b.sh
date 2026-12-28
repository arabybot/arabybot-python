freebsd-version -ku; chmod 755 495.domains; python3 tests/test.py 2>&1 | tail -n 60
echo "== beside periodic itself"
mkdir -p /usr/local/etc/periodic/daily; install -m 755 495.domains /usr/local/etc/periodic/daily/
cat >> /etc/periodic.conf <<'C'
daily_domains_enable="YES"
daily_domains_list="freebsd.org arabyhost.com arabybot.com wikipedia.org gov.sa denic.de"
daily_domains_certificates="www.freebsd.org arabyhost.com"
daily_domains_verbose="YES"
daily_output="/tmp/daily"
C
periodic /usr/local/etc/periodic/daily; cat /tmp/daily | head -60
/usr/local/etc/periodic/daily/495.domains; echo "code $?"
fetch -v -T 20 -o - https://rdap.verisign.com/com/v1/domain/arabyhost.com 2>&1 | cut -c1-300 | head -20; echo
fetch -v -T 20 -o - --user-agent='freebsd-domain-expiry/1.0.0 (+https://arabyhost.com)' https://rdap.verisign.com/com/v1/domain/ARABYHOST.COM 2>&1 | cut -c1-300 | head -20; echo
curl -sv -m 20 -o /dev/null https://rdap.verisign.com/com/v1/domain/arabyhost.com 2>&1 | grep -E "^[<>]" | head -30
