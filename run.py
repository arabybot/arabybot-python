import json,subprocess,re
L=json.load(open('list.json')); W=__import__('os').getcwd()
def sh(c):
    r=subprocess.run(c,shell=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=60); return r.returncode,r.stdout.decode('utf8','replace').strip()
T={
 'bind':"docker exec bind named-checkzone example.com /w/z/%s.zone",
 'nsd':"docker exec nsd %s example.com /w/z/%%s.zone"%open('nsdbin').read().strip(),
 'knot':"docker exec knot kzonecheck -v -o example.com /w/z/%s.zone",
 'pdns':"docker exec pdns bash /w/pd.sh %s",
 'ours':"v/bin/dns-zone-check z/%s.zone"}
out={}
for n,t in L:
    out[n]={'t':t}
    print('########',n,'|',t)
    for k,c in T.items():
        rc,o=sh(c%n); out[n][k]=[rc,o]; print(f'--- {k} exit {rc}'); print('\n'.join(l[:300] for l in o.split('\n')[:9]))
json.dump(out,open('../out/res.json','w'),ensure_ascii=False,indent=1)
