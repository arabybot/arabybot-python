export DEBIAN_FRONTEND=noninteractive; apt-get update -qq >/dev/null; apt-get install -y -qq asterisk curl openssl python3 ca-certificates >/tmp/apt.log 2>&1 || tail -5 /tmp/apt.log
sh /src/tests/setup.sh
chown root:asterisk /etc/arabybot-missed-call.conf; chmod 640 /etc/arabybot-missed-call.conf
install -d -m 750 -o asterisk -g asterisk /var/lib/arabybot-missed-call
cp /src/asterisk/extensions_arabybot.conf /etc/asterisk/
cp /t/ast/*.conf /etc/asterisk/; chmod 644 /etc/asterisk/*.conf
D=$(find / -xdev -name 'beep.gsm' 2>/dev/null | head -1); mkdir -p $(dirname $D)/custom; cp $D $(dirname $D)/custom/arabybot-press-1.gsm
asterisk -V; asterisk -U asterisk -G asterisk; sleep 8; asterisk -rx 'module load chan_pjsip.so' >/dev/null; asterisk -rx 'pjsip show endpoints' | grep -c Endpoint
python3 /t/ast.py; asterisk -rx 'dialplan show arabybot-hangup' | head -8
grep -iE 'error|warn' /var/log/asterisk/messages* 2>/dev/null | grep -iE 'arabyb|filter|gosub|syntax|system' | tail -5
