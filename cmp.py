# FOP against hb-view: same glyph size, trimmed, blurred a little, mean difference in per cent of the ink
import subprocess as S,os
W='/tmp/w/'; L=open('lines.txt',encoding='utf8').read().split('\n')[:4]; F=[l.split('|')[0] for l in open('fonts.txt').read().split('\n') if l]
def sh(*a): return S.run(a,capture_output=True,text=True)
for n in F:
    if not os.path.exists(W+n+'.pdf'): print(n,'NO PDF'); continue
    row=[]
    for i,l in enumerate(L):
        a,b=W+f'{n}-{i+1}.png',W+f'{n}-h{i+1}.png'
        sh('pdftoppm','-r','144','-png','-gray','-singlefile','-f',str(i+1),'-l',str(i+1),W+n+'.pdf',a[:-4]); 
        sh('hb-view','--font-size=72','--direction=rtl','--script=arab','--language=ar','--margin=20','-O','png','-o',b,W+'f/'+n+'.ttf',l)
        for x in(a,b): sh('convert',x,'-background','white','-flatten','-colorspace','Gray','-trim','+repage',x)
        d=sh('identify','-format','%w %h\n',a,b).stdout.split()
        if len(d)<4: row.append('?'); continue
        w,h=max(int(d[0]),int(d[2])),max(int(d[1]),int(d[3]))
        for x in(a,b): sh('convert',x,'-gravity','NorthEast','-background','white','-extent',f'{w}x{h}','-blur','0x1.5',x+'.c.png')
        diff=float(sh('convert',a+'.c.png',b+'.c.png','-compose','Difference','-composite','-format','%[fx:mean]','info:').stdout or 9); ink=float(sh('convert',b+'.c.png','-negate','-format','%[fx:mean]','info:').stdout or 1)
        row.append(f'{100*diff/ink:.0f}%({d[0]}x{d[1]}/{d[2]}x{d[3]})')
    t=S.run(['pdftotext','-layout',W+n+'.pdf','-'],capture_output=True,text=True).stdout
    print(n,' '.join(row),'| copied text:',' / '.join(' '.join(x.split()) for x in t.split('\f') if x.strip()))
