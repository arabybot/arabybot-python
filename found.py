# how many of the words can be found again in the text of the PDF (after the usual NFKC folding a viewer's search does)
import subprocess as S,unicodedata as U,re,os
W='/tmp/w/'; L=open('lines.txt',encoding='utf8').read().split('\n'); F=[l.split('|')[0] for l in open('fonts.txt').read().split('\n') if l]
cl=lambda s: re.sub('[\u200b-\u200f\u202a-\u202e\u2066-\u2069\u0640\u064b-\u0652\u0670]','',U.normalize('NFKC',s))
for n in F:
    r=[]
    for i in(0,1,4,5):
        t=cl(S.run(['pdftotext','-raw','-f',str(i+1),'-l',str(i+1),W+n+'.pdf','-'],capture_output=True,text=True).stdout); w=[cl(x) for x in re.findall(r'[\w/-]+',L[i])]
        r.append(f"{sum(x in t for x in w)}/{len(w)}")
    print('FOUND',n,*r)
