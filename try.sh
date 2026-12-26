#!/bin/bash
mkdir -p report; exec > >(tee report/sum.txt) 2>&1
echo "postfix postfix/main_mailer_type select Internet Site" | sudo debconf-set-selections; echo "postfix postfix/mailname string mx.example.com" | sudo debconf-set-selections
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postfix rsyslog > /dev/null 2>&1; postconf mail_version
python3 tests/test_postfix_whatsapp.py 2>&1 | tail -3; python3 api.py & python3 mx.py & 
sudo useradd --system --no-create-home --shell /usr/sbin/nologin wamail
sudo install -m 755 postfix-whatsapp postfix-why /usr/local/bin/
sed -e 's/abk_YOUR_SEND_KEY/abk_trial\napi = http:\/\/127.0.0.1:8099/' -e 's/^oncall.*/oncall = 201001234567\nflaky = 201000000500\nwrong = 201000000422\npair = 201001234567, 201000000500/' whatsapp.ini | sudo tee /etc/postfix/whatsapp.ini > /dev/null
sudo chown root:wamail /etc/postfix/whatsapp.ini; sudo chmod 640 /etc/postfix/whatsapp.ini
printf 'whatsapp  unix  -  n  n  -  5  pipe\n  flags=q user=wamail argv=/usr/local/bin/postfix-whatsapp\n  --sender ${sender} --client ${client_address} --queue ${queue_id} ${recipient}\n' | sudo tee -a /etc/postfix/master.cf > /dev/null
#sudo postconf -M 'whatsapp/unix=whatsapp unix - n n - 5 pipe flags=q user=wamail argv=/usr/local/bin/postfix-whatsapp --sender ${sender} --client ${client_address} --queue ${queue_id} ${recipient}'
echo 'whatsapp.example.com whatsapp:
trial.example smtp:[127.0.0.1]:2525' | sudo tee /etc/postfix/transport > /dev/null; sudo postmap /etc/postfix/transport
sudo postconf -e transport_maps=hash:/etc/postfix/transport smtpd_authorized_xclient_hosts=127.0.0.1 whatsapp_destination_recipient_limit=1 myhostname=mx.example.com inet_protocols=ipv4 minimal_backoff_time=5s queue_run_delay=5s
sudo systemctl restart rsyslog postfix; sleep 2; sudo postfix check && echo "check ok"
w() { printf 'From: monitor@example.com\nTo: %s\nSubject: %s\nMessage-ID: <%s@example.com>\nMIME-Version: 1.0\nContent-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: 8bit\n\n%s\n' "$1" "$2" "$RANDOM$RANDOM" "$3" | /usr/sbin/sendmail -f monitor@example.com "$1"; }
w oncall@whatsapp.example.com 'Disk almost full on web1' $'The disk of web1 is at 93%.\n\nFree space: 14 GB\n-- \nsignature'
w oncall@whatsapp.example.com '=?utf-8?B?2KfZhNmG2LPYrtipINin2YTYp9it2KrZitin2LfZitipINmB2LTZhNiq?=' 'النسخة الاحتياطية لم تكتمل الليلة.'
w flaky@whatsapp.example.com 'Fails once' 'then goes'
w wrong@whatsapp.example.com 'Refused' 'comes back'
w pair@whatsapp.example.com 'For two' 'one of them fails once'
w stranger@whatsapp.example.com 'Nobody' 'comes back'
w 201112223334@whatsapp.example.com 'A bare number' 'comes back, any_number is off'
python3 - <<'P'
import smtplib
from email.message import EmailMessage
m = EmailMessage(); m["From"] = "shop@example.com"; m["To"] = "oncall@whatsapp.example.com"; m["Subject"] = "New order 1042"; m["Message-ID"] = "<order1042@example.com>"
m.set_content("<html><head><style>p{color:red}</style></head><body><p>Order <b>1042</b></p><p>Total: 480 EGP &amp; paid</p></body></html>", subtype="html"); m.add_attachment(b"%PDF", maintype="application", subtype="pdf", filename="invoice-1042.pdf")
s = smtplib.SMTP("127.0.0.1", 25); s.send_message(m); s.quit()
P
for u in ok nobody full listed relay group grey; do w $u@trial.example "for $u" text; done; w someone@no-such-domain-trial.invalid nodomain text
sleep 5; sudo postqueue -f; sleep 9; sudo postqueue -f; sleep 4
echo "--- what ArabyBot got"; cat /tmp/api.jsonl
echo "--- postfix log of the gateway"; sudo grep "postfix/pipe" /var/log/mail.log | sed -E 's/^\S+ \S+ //' | cut -c1-330
echo "--- a stranger from the Internet"; python3 - <<'P'
import smtplib
s = smtplib.SMTP("127.0.0.1", 25); s.ehlo(); print(s.docmd("XCLIENT", "ADDR=203.0.113.9 NAME=stranger.example")); s.ehlo(); print(s.docmd("MAIL FROM:<a@b.example>")); print(s.docmd("RCPT TO:<oncall@whatsapp.example.com>")); s.close()
P
echo "--- another machine may not send"; sudo -u wamail /usr/local/bin/postfix-whatsapp --client 203.0.113.9 --sender a@b.example oncall@whatsapp.example.com < try.sh; echo "exit $?"
echo "--- wrong key"; sudo sed 's/abk_trial/abk_wrong/' /etc/postfix/whatsapp.ini | sudo tee /tmp/w.ini > /dev/null; sudo chown root:wamail /tmp/w.ini; sudo chmod 640 /tmp/w.ini; printf 'Subject: x\n\ny\n' | sudo -u wamail /usr/local/bin/postfix-whatsapp --config /tmp/w.ini oncall@whatsapp.example.com; echo "exit $?"
echo "--- readable key"; sudo chmod 644 /tmp/w.ini; printf 'Subject: x\n\ny\n' | sudo -u wamail /usr/local/bin/postfix-whatsapp --config /tmp/w.ini oncall@whatsapp.example.com; echo "exit $?"
echo "--- postfix-why"; sudo postfix-why --to trial; echo; sudo postfix-why --json | python3 -c "import json,sys; d=json.load(sys.stdin); print({k:d[k] for k in ('deliveries','sent','late','trying','refused')}); print({n:{c['cause']:c['count'] for c in v} for n,v in d['causes'].items()})"
echo "--- journal"; sudo mv /var/log/mail.log /var/log/m.bak; sudo postfix-why --since 1h | head -8; sudo cp /var/log/m.bak report/mail.log; sudo chmod 644 report/mail.log
kill %1 %2; echo 12; ls -la report
