mkdir -p ../out; O=$(cd ../out && pwd); A='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
curl -s -m 30 -A "$A" -o $O/robots.txt -w "robots %{http_code}\n" https://adala.justice.gov.ma/robots.txt >> $O/sum.txt; head -30 $O/robots.txt >> $O/sum.txt
curl -s -m 30 -A "$A" -o $O/sggrobots.txt -w "sgg robots %{http_code}\n" https://www.sgg.gov.ma/robots.txt >> $O/sum.txt; head -20 $O/sggrobots.txt >> $O/sum.txt
grep -qi 'disallow: */ *$' $O/robots.txt && { echo closed >> $O/sum.txt; exit 0; }
curl -s -m 60 -A "$A" -o $O/r26.html -w "r26 %{http_code} %{size_download}\n" https://adala.justice.gov.ma/resources/26 >> $O/sum.txt
python3 - <<'P' >> $O/sum.txt
import re,html,os,urllib.parse
O=os.path.abspath('../out')+'/'
s=open(O+'r26.html',encoding='utf8',errors='replace').read()
u=set(re.findall(r'(?:https?://adala\.justice\.gov\.ma)?/?api/uploads/[^"\\<>]+?\.pdf',s)); print(len(u))
w=[x for x in u if 'الساعة القانونية' in urllib.parse.unquote(html.unescape(x)) or 'التوقيت' in urllib.parse.unquote(html.unescape(x))]
open(O+'urls.txt','w').write('\n'.join(sorted(w))); print('\n'.join(urllib.parse.unquote(x)[-150:] for x in sorted(w)))
P
true
