# The script alone, against the stand-in. Prints one line per check.
S=/usr/local/bin/arabybot-missed-call; C=/etc/arabybot-missed-call.conf; bad=0
is() { if [ "$2" = "$3" ]; then echo "ok   $1"; else bad=1; echo "FAIL $1: got [$2] wanted [$3]"; fi; }
last() { tail -n 1 /tmp/api.log | python3 -c "import json,sys;d=json.loads(sys.stdin.read() or '{}');print(eval(sys.argv[1]))" "$1"; }
count() { wc -l < /tmp/api.log | tr -d ' '; }
none='no message: this is not a mobile number we can write to'
while IFS='|' read -r in want; do is "number $in" "$($S check "$in")" "${want:-$none}"; done <<'N'
01001234567|201001234567
1001234567|201001234567
+201001234567|201001234567
00201001234567|201001234567
+20 100 123 4567|201001234567
0223456789|
101|
anonymous|
|
+966501234567|
N
sed 's/^MOBILE=.*/MOBILE=/' $C > /tmp/all.conf
is 'every number allowed' "$(ARABYBOT_CONF=/tmp/all.conf $S check +966501234567)" 966501234567
$S caller 01001230001 2>/tmp/e; is 'caller: exit' $? 0
is 'caller: what was sent' "$(last "d['to'],d['template'],d['language'],d['variables'],d['key ok'],d['type'],d['path']")" "('201001230001', 'missed_call', 'en', ['Al Nour Clinic'], True, 'application/json', '/api/v1/messages/template')"
is 'caller: the log hides the number' "$(cat /tmp/e)" 'sent to ...0001'
n=$(count); $S caller 01001230001 2>/dev/null; is 'caller: not twice in an hour' "$(count)" "$n"
$S staff 0223456789 "Sales" 2>/dev/null; is 'staff: a landline is reported too' "$(last "d['to'],d['template'],d['variables'][0],d['variables'][1][:7]")" "('201001234567', 'missed_call_staff', '0223456789', 'Sales, ')"
$S staff '' "المبيعات" 2>/dev/null; is 'staff: hidden number, Arabic line' "$(last "d['variables'][0],d['variables'][1][:9]")" "('hidden number', 'المبيعات,')"
$S staff '01001230009"},{"to":"1' 'x","y":"z\' 2>/dev/null; is 'staff: quotes cannot leave their field' "$(last "sorted(d)==['key ok','language','path','reference','template','to','type','variables'] and d['variables'][1].startswith('x,y:z, ')")" True
n=$(count); $S caller 01001230503 2>/dev/null; is 'busy twice: third try' "$(($(count) - n))" 3
is 'the same reference each time' "$(tail -n 3 /tmp/api.log | python3 -c "import json,sys;print(len({json.loads(l)['reference'] for l in sys.stdin}))")" 1
n=$(count); $S caller 01001230202 2>/tmp/e; is 'uncertain: not sent again' "$(($(count) - n)) $(cat /tmp/e)" '1 not sure whether it arrived at ...0202, not sent again'
$S caller 01001230409 2>/tmp/e; is 'refused: exit' $? 1; is 'refused: the reason' "$(cat /tmp/e)" 'refused for ...0409: 409 The template is in review.'
sed 's/^KEY=.*/KEY=abk_wrong/' $C > /tmp/wrong.conf; ARABYBOT_CONF=/tmp/wrong.conf $S caller 01001230010 2>/tmp/e; is 'revoked key' "$(cat /tmp/e)" 'refused for ...0010: 401 This key was revoked.'
sed 's/^KEY=.*/KEY=/' $C > /tmp/nokey.conf; ARABYBOT_CONF=/tmp/nokey.conf $S caller 01001230011 2>/tmp/e; is 'no key' "$? $(cat /tmp/e)" '2 KEY is missing in /tmp/nokey.conf. It starts with abk_'
printf 'KEY=$(touch /tmp/ran)\nCOUNTRY=20\nPATH=/x\n' > /tmp/evil.conf; ARABYBOT_CONF=/tmp/evil.conf $S caller 01001230012 2>/dev/null; is 'settings are read, not run' "$([ -e /tmp/ran ] && echo ran || echo no)" no
sed -e 's/^MAX_PER_HOUR=.*/MAX_PER_HOUR=2/' $C > /tmp/max.conf; echo STATE=/tmp/st >> /tmp/max.conf; n=$(count); for i in 1 2 3 4; do ARABYBOT_CONF=/tmp/max.conf $S caller 0100123002$i 2>/tmp/e; done; is 'limit for one hour' "$(($(count) - n)) $(cat /tmp/e)" '2 nothing sent: 2 messages went out this hour (MAX_PER_HOUR)'
sed 's/^STAFF=.*/STAFF="201001234567 201001230077"/' $C > /tmp/two.conf; n=$(count); ARABYBOT_CONF=/tmp/two.conf $S staff 01001230013 Shop 2>/dev/null; is 'two people in the team' "$(($(count) - n))" 2
[ $bad = 0 ] && echo 'ALL OK' || echo 'SOME FAILED'
