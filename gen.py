# one .fo per font (a line per page), one config with every font
import html,os,sys
F=[l.split('|') for l in open('fonts.txt').read().split('\n') if l]
L=open('lines.txt',encoding='utf8').read().split('\n')[:6]
W='/tmp/w/'
c='<?xml version="1.0"?>\n<fop version="1.0"><renderers><renderer mime="application/pdf"><fonts>\n'
for n,p in F:
    f=W+'f/'+n+'.ttf'
    if os.path.getsize(f)<5000: print('MISSING',n); continue
    c+=f'<font embed-url="file:{f}" kerning="yes"><font-triplet name="{n}" style="normal" weight="normal"/></font>\n'
    s=f'''<?xml version="1.0" encoding="UTF-8"?>
<fo:root xmlns:fo="http://www.w3.org/1999/XSL/Format"><fo:layout-master-set><fo:simple-page-master master-name="p" page-width="260mm" page-height="50mm" margin="8mm"><fo:region-body/></fo:simple-page-master></fo:layout-master-set>
<fo:page-sequence master-reference="p" writing-mode="rl-tb" language="ar" font-family="{n}" font-size="36pt"><fo:flow flow-name="xsl-region-body">
'''+''.join(f'<fo:block{" break-before=\"page\"" if i else ""}>{html.escape(l)}</fo:block>\n' for i,l in enumerate(L))+'</fo:flow></fo:page-sequence></fo:root>'
    open(W+n+'.fo','w',encoding='utf8').write(s)
open(W+'all.xconf','w').write(c+'</fonts></renderer></renderers></fop>\n')
