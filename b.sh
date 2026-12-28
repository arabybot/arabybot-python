freebsd-version; set -x
mkdir -p /usr/local/etc/periodic/daily
cd /usr/local/etc/periodic/daily
fetch https://arabyhost.com/freebsd/495.domains
sha256 -c 0ec8ca2774500f39f2d7c6115fd23d899d64e2337b9ff09f979b537f77a4d32c 495.domains; echo "code $?"
sha256 -c 1ec8ca2774500f39f2d7c6115fd23d899d64e2337b9ff09f979b537f77a4d32c 495.domains; echo "code $?"
chmod 755 495.domains
cat >> /etc/periodic.conf <<'C'
daily_domains_enable="YES"
daily_domains_list="arabyhost.com wikipedia.org"
daily_domains_certificates="www.freebsd.org smtp.gmail.com:465 smtp.gmail.com:587"
C
/usr/local/etc/periodic/daily/495.domains now; echo "code $?"
/usr/local/etc/periodic/daily/495.domains; echo "code $?"
grep -n "root" /etc/mail/aliases | head -5; ls -l /etc/aliases /etc/dma /etc/periodic.conf; which newaliases; newaliases; echo "newaliases $?"; grep daily /etc/crontab; wc -l 495.domains
