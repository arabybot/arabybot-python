export DEBIAN_FRONTEND=noninteractive; apt-get update -qq >/dev/null; apt-get install -y -qq kamailio kamailio-extra-modules kamailio-utils-modules curl openssl python3 ca-certificates >/tmp/apt.log 2>&1 || tail -5 /tmp/apt.log
sh /src/tests/setup.sh; kamailio -v | head -1; dpkg -S http_async_client.so htable.so textops.so textopsx.so 2>&1 | cut -c1-120
python3 - <<'P'
import re
p='/etc/kamailio/kamailio.cfg'; s=open(p).read()
s=s.replace('#!KAMAILIO\n','#!KAMAILIO\n#!define ARABYBOT_KEY "abk_test_0123456789"\n#!define ARABYBOT_TEMPLATE "missed_call_staff"\n#!define ARABYBOT_LANGUAGE "en"\n',1)
i=s.index('####### Routing Logic ########'); s=s[:i]+'include_file "arabybot-missed-call.cfg"\n\n'+s[i:]
a='failure_route[MANAGE_FAILURE] {\n'; assert a in s; s=s.replace(a,a+'\troute(ARABYBOT_MISSED);\n',1)
s=s.replace('/* add local domain aliases','/* */\nalias="127.0.0.1"\nlisten=udp:127.0.0.1:5060\n/* add local domain aliases',1)
s=re.sub(r'modparam\("tm", "fr_inv_timer", \d+\)','modparam("tm", "fr_inv_timer", 4000)',s)
open(p,'w').write(s)
P
cp /src/kamailio/arabybot-missed-call.cfg /etc/kamailio/
kamailio -c 2>&1 | tail -4
kamailio -P /tmp/k.pid -E -e 2>/tmp/kam.log; sleep 3; kamcmd htable.sets arabybot_phones s:101 s:201001234567; kamcmd htable.sets arabybot_phones s:102 s:201001234567; kamcmd htable.sets arabybot_phones s:103 s:201001234567
python3 /t/kam.py; grep -iE 'arabybot|error|critical' /tmp/kam.log | cut -c1-260 | tail -12
