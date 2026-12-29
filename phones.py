# every country's own example mobile number, as people write it at home and abroad
import phonenumbers as p, subprocess, json
from phonenumbers import PhoneNumberFormat as F, PhoneNumberType as T
rows=[]
for r in sorted(p.SUPPORTED_REGIONS):
    n=p.example_number_for_type(r,T.MOBILE)
    if not n: continue
    e=p.format_number(n,F.E164)[1:]
    rows.append([p.format_number(n,F.NATIONAL),r,e]); rows.append([p.format_number(n,F.INTERNATIONAL),r,e])
json.dump(rows,open('rows.json','w'))
out=subprocess.run(['php','-r','require "arabybotwhatsapp/class/arabybotphone.class.php"; $b=0; $n=0; foreach (json_decode(file_get_contents("rows.json"),true) as $r) { $n++; $g=ArabyBotPhone::of($r[0],$r[1]); if ($g!==$r[2]) { $b++; echo "phone $r[1] $r[0] wanted $r[2] got $g\n"; } } echo "$b of $n phone numbers differ\n";'],capture_output=True,text=True); print(out.stdout[-6000:],out.stderr[-500:])
