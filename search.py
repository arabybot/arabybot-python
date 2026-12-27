import pypdfium2 as P,re,unicodedata as U,subprocess as S
L=open('lines.txt',encoding='utf8').read().split('\n'); W='/tmp/w/'
cl=lambda s: re.sub('[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u0652\u0670]','',s)
ws=[(i,w) for i in(0,4,5) for w in re.findall(r'[\w/-]+',cl(L[i]))]
for n in [l.split('|')[0] for l in open('fonts.txt').read().split('\n') if l]:
    d=P.PdfDocument(W+n+'.pdf'); ok=0; miss=[]; raw=0
    for i,w in ws:
        t=d[i].get_textpage(); hit=t.search(w).get_next(); ok+=bool(hit)
        if not hit: miss.append(w)
        raw+=w in U.normalize('NFKC',cl(t.get_text_range()))
    print('PDFIUM',n,f'{ok}/{len(ws)} nfkc {raw}/{len(ws)}',' '.join(miss)[:90])
