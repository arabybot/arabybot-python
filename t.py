# Opens addresses from an open government list a second time, from this machine's network. Prints row keys and codes only.
import json,zipfile,io,hashlib,subprocess,threading,concurrent.futures as cf,urllib.request,urllib.parse as U,collections,time
UA='Mozilla/5.0 (compatible; ArabyHost open data study; +https://arabyhost.com/)'
subprocess.run(['curl','-sSL','-m','120','-o','h.zip','https://media.taiwan.net.tw/XMLReleaseAll_public/v2.0/Zh_tw/Hotel-json.zip'],check=True)
z=zipfile.ZipFile('h.zip'); n=[x for x in z.namelist() if x.endswith('HotelList.json')][0]
H=json.loads(z.read(n).decode('utf-8-sig'))['Hotels']; want=set(open('rows.txt').read().split()); W={}
for h in H:
    w=(h.get('WebsiteURL') or '').strip().replace(' ','%20'); k=hashlib.sha256(w.encode()).hexdigest()[:12]
    if k in want: W[k]=w
print('hotels',len(H),'rows',len(want),'found',len(W),flush=True); L=collections.defaultdict(threading.Lock)
def go(t):
    k,w=t; h=(U.urlsplit(w).hostname or '').lower().split('.'); d='.'.join(h[-3:] if len(h)>2 and h[-2] in('com','net','org','idv') else h[-2:])
    with L[d]:
        r=subprocess.run(['curl','-sL','--compressed','-m','25','--max-redirs','10','-A',UA,'-H','Accept-Language: zh-TW,zh;q=0.9,en;q=0.5','-o','/dev/null','-w','%{http_code}',w],capture_output=True); time.sleep(.3)
    return k,r.stdout.decode(),r.returncode
with cf.ThreadPoolExecutor(40) as ex: R=list(ex.map(go,W.items()))
print(collections.Counter((c,rc) for _,c,rc in R).most_common(30)); open('rows-out.txt','w').write(''.join(f'{k} {c} {rc}\n' for k,c,rc in R))
