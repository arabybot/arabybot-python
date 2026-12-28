# writes pkg/test.fo and pkg/fop.xconf
F=[('Scheherazade New','ScheherazadeNew-Regular.ttf','no joining at all'),('Lateef','Lateef-Regular.ttf','no joining at all'),('Harmattan','Harmattan-Regular.ttf','no joining at all'),('Aref Ruqaa','ArefRuqaa-Regular.ttf','no joining at all'),('Almarai','Almarai-Regular.ttf','lam-alef wrong'),('Readex Pro','ReadexPro.ttf','lam-alef wrong'),('El Messiri','ElMessiri.ttf','vowel marks misplaced'),('Markazi Text','MarkaziText.ttf','small differences')]
T=['مرحبًا بكم في تجربة الخط العربي','لا لأ لإ لآ الله بلا السلام','بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ']
c='<?xml version="1.0" encoding="UTF-8"?>\n<fop version="1.0">\n  <renderers>\n    <renderer mime="application/pdf">\n      <fonts>\n'
for n,f,_ in F: c+=f'        <font embed-url="fonts/{f}" kerning="yes"><font-triplet name="{n}" style="normal" weight="normal"/></font>\n'
open('pkg/fop.xconf','w',encoding='utf-8').write(c+'      </fonts>\n    </renderer>\n  </renderers>\n</fop>\n')
s='''<?xml version="1.0" encoding="UTF-8"?>
<!-- One page per font. First three lines: no language property. Last three lines: the same text with language="ar". Both halves should look the same. -->
<fo:root xmlns:fo="http://www.w3.org/1999/XSL/Format">
  <fo:layout-master-set>
    <fo:simple-page-master master-name="p" page-width="210mm" page-height="150mm" margin="12mm"><fo:region-body/></fo:simple-page-master>
  </fo:layout-master-set>
'''
for n,f,w in F:
    s+=f'''  <fo:page-sequence master-reference="p">
    <fo:flow flow-name="xsl-region-body">
      <fo:block font-family="Helvetica" font-size="10pt" space-after="3mm">{n} ({f})</fo:block>
      <fo:block font-family="Helvetica" font-size="8pt" color="#555555">without language</fo:block>
      <fo:block-container writing-mode="rl-tb" font-family="{n}" font-size="24pt">
'''+''.join(f'        <fo:block>{t}</fo:block>\n' for t in T)+f'''      </fo:block-container>
      <fo:block font-family="Helvetica" font-size="8pt" color="#555555" space-before="5mm">language="ar"</fo:block>
      <fo:block-container writing-mode="rl-tb" font-family="{n}" font-size="24pt">
'''+''.join(f'        <fo:block language="ar">{t}</fo:block>\n' for t in T)+'''      </fo:block-container>
    </fo:flow>
  </fo:page-sequence>
'''
open('pkg/test.fo','w',encoding='utf-8').write(s+'</fo:root>\n')
