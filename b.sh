freebsd-version -ku; chmod 755 495.domains; python3 tests/test.py 2>&1 | tail -n 60
echo "== beside periodic itself"
mkdir -p /usr/local/etc/periodic/daily; install -m 755 495.domains /usr/local/etc/periodic/daily/
cat >> /etc/periodic.conf <<'C'
daily_domains_enable="YES"
daily_domains_list="freebsd.org arabyhost.com arabybot.com wikipedia.org archive.net example.info google.shop web.dev gov.sa denic.de"
daily_domains_certificates="www.freebsd.org arabyhost.com"
daily_domains_verbose="YES"
daily_output="/tmp/daily"
C
periodic /usr/local/etc/periodic/daily; cat /tmp/daily | head -60
sed -i "" "/verbose/d" /etc/periodic.conf; /usr/local/etc/periodic/daily/495.domains now; echo "code $?"; /usr/local/etc/periodic/daily/495.domains; echo "code $?"
