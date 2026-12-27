import fpdf,sys,glob,os
from fpdf import FPDF
from fontTools.ttLib import TTFont as F
T=["طلبك رقم 1,500 جاهز، ويصلك يوم 27/12/2026 الساعة 10:30 (بخصم 20%).","يوم الساعة بخصم","ويصلك يوم الساعة 10:30 بخصم 20","WhatsApp أهلاً نقدًا"]
p=FPDF(format=(210,297)); p.add_page()
for f in sorted(glob.glob("f/*.ttf")):
    n=os.path.basename(f)[:-4]; c=F(f).getBestCmap(); miss="".join(x for x in "/%()W1,.:؟،" if ord(x) not in c)
    p.add_font(n,"",f); p.set_text_shaping(False); p.set_font("Helvetica",size=8); p.set_x(10); p.cell(0,6,f"{n}  missing: {miss or '-'}",new_x="LMARGIN",new_y="NEXT")
    p.set_font(n,size=14); p.set_text_shaping(True,direction="rtl")
    for t in T: p.cell(0,8,t,align="R",new_x="LMARGIN",new_y="NEXT")
p.output(sys.argv[1]); print(fpdf.__version__)
