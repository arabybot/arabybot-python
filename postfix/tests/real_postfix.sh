#!/bin/bash
# Delivers mail through a real Postfix with a stand-in for ArabyBot's API. For a throw-away Ubuntu machine only: it changes the mail server.
set -eu
cd "$(dirname "$0")/.."
echo "postfix postfix/main_mailer_type select Internet Site" | sudo debconf-set-selections
echo "postfix postfix/mailname string mx.example.com" | sudo debconf-set-selections
sudo apt-get update -qq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq postfix rsyslog > /dev/null
postconf mail_version

GOT=$(mktemp); export GOT
python3 - <<'P' &
import http.server, json, os
seen, broken = set(), {"201000000500"}
class Api(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        code = 422 if data["to"] == "201000000422" else 500 if data["to"] in broken else 200
        broken.discard(data["to"])
        state = "refused" if code != 200 else "known" if data["reference"] in seen else "new"
        if code == 200: seen.add(data["reference"])
        with open(os.environ["GOT"], "a") as file: file.write("%s %s %s\n" % (state, data["to"], " | ".join(data["variables"])))
        body = json.dumps({"error_code": "template_not_found", "message_en": "No approved template has this name."}).encode()
        self.send_response(code); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
http.server.ThreadingHTTPServer(("127.0.0.1", 8099), Api).serve_forever()
P
API=$!; trap 'kill $API' EXIT

sudo useradd --system --no-create-home --shell /usr/sbin/nologin wamail
sudo install -m 755 postfix-whatsapp /usr/local/bin/
sed -e 's|abk_YOUR_SEND_KEY|abk_trial\napi = http://127.0.0.1:8099|' -e '/^\[people\]/,$d' whatsapp.ini | sudo tee /etc/postfix/whatsapp.ini > /dev/null
printf '[people]\noncall = 201001234567\nwrong = 201000000422\npair = 201001234567, 201000000500\n' | sudo tee -a /etc/postfix/whatsapp.ini > /dev/null
sudo chown root:wamail /etc/postfix/whatsapp.ini; sudo chmod 640 /etc/postfix/whatsapp.ini
# The three lines of the read-me, word for word
sed -n '/^   whatsapp  unix/,/recipient}$/p' README.md | sed 's/^   //' | sudo tee -a /etc/postfix/master.cf
echo 'whatsapp.example.com whatsapp:' | sudo tee /etc/postfix/transport > /dev/null; sudo postmap /etc/postfix/transport
sudo postconf -e transport_maps=hash:/etc/postfix/transport whatsapp_destination_recipient_limit=1 myhostname=mx.example.com inet_protocols=ipv4 minimal_backoff_time=3s queue_run_delay=3s smtpd_authorized_xclient_hosts=127.0.0.1
sudo systemctl restart rsyslog postfix; sleep 2

mail() { printf 'Subject: %s\nMessage-ID: <%s@example.com>\nContent-Type: text/plain; charset=utf-8\n\n%s\n' "$2" "$RANDOM$RANDOM" "$3" | /usr/sbin/sendmail -f monitor@example.com "$1@whatsapp.example.com"; }
mail oncall 'Disk almost full on web1' $'web1 is at 93%.\n\nFree: 14 GB\n-- \nroot'
mail oncall '=?utf-8?B?2KfZhNmG2LPYrtipINin2YTYp9it2KrZitin2LfZitipINmB2LTZhNiq?=' 'لم تكتمل الليلة.'
mail wrong 'Refused' 'x'
mail stranger 'Nobody' 'x'
mail pair 'For two' 'one of them fails once'
python3 - <<'P'
import smtplib
s = smtplib.SMTP("127.0.0.1", 25); s.ehlo(); s.docmd("XCLIENT", "ADDR=203.0.113.9 NAME=stranger.example"); s.ehlo(); s.docmd("MAIL FROM:<a@b.example>")
code, said = s.docmd("RCPT TO:<oncall@whatsapp.example.com>")
assert code in (454, 554) and b"Relay access denied" in said, (code, said)
P
for _ in $(seq 30); do grep -q '^new 201000000500' "$GOT" && break; sudo postqueue -f; sleep 1; done; sleep 1

echo '--- what the API got'; cat "$GOT"
echo '--- the mail log'; sudo grep 'postfix/pipe' /var/log/mail.log | cut -c1-300
has() { grep -qF -- "$1" "$2" || { echo "MISSING: $1"; exit 1; }; }
sudo cp /var/log/mail.log /tmp/mail.log; sudo chmod 644 /tmp/mail.log
has 'new 201001234567 Disk almost full on web1 | web1 is at 93%.; Free: 14 GB' "$GOT"
has 'new 201001234567 النسخة الاحتياطية فشلت | لم تكتمل الليلة.' "$GOT"
has 'new 201000000500 For two' "$GOT"
[ "$(grep -c '^new 201001234567 For two' "$GOT")" = 1 ] || { echo 'the first phone got it twice'; exit 1; }
has 'status=bounced (ArabyBot: template_not_found: No approved template has this name.)' /tmp/mail.log
has 'status=bounced (nobody is listed under stranger)' /tmp/mail.log
echo 'all right'
