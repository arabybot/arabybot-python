import subprocess
from concurrent.futures import ThreadPoolExecutor as T
A='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'
def g(u):
    r=[]
    for _ in range(2):
        o=subprocess.run(['curl','-sSL','-m','25','-o','/tmp/x'+str(abs(hash(u))),'-A',A,'-w','%{http_code} %{url_effective}',u],capture_output=True); r.append((o.stdout.decode('utf8','replace'),o.stderr.decode('utf8','replace').strip()[:110]))
        if r[-1][0].startswith('200'): break
    import re,html
    try: s=open('/tmp/x'+str(abs(hash(u))),encoding='utf8',errors='replace').read(); m=re.search(r'(?is)<title[^>]*>(.*?)</title>',s); t=html.unescape(re.sub(r'\s+',' ',m[1]))[:90] if m else ''
    except Exception: t=''
    return u,r[-1],t
with T(10) as p:
    for u,(o,e),t in p.map(g,open('urls.txt').read().split()): print(u,'|',o[:150],'|',e,'|',t)
