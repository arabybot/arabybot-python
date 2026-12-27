from fpdf import FPDF
import reportlab, glob, re, os
p=FPDF(format=(100,60)); p.add_page(); p.add_font("A","","Amiri-Regular.ttf"); p.set_font("A",size=20); p.set_text_shaping(True,direction="rtl")
p.text(10,20,"السعر 1,500 جنيه"); p.set_y(30); p.cell(0,10,"السعر 1,500 جنيه",align="R"); p.output("t-text.pdf")
d=os.path.dirname(reportlab.__file__)
for f in ("platypus/tables.py","platypus/paragraph.py","rl_config.py","lib/rl_accel.py","pdfbase/ttfonts.py"):
    t=open(d+"/"+f,encoding="utf-8").read()
    print(f,[l.strip()[:110] for l in t.splitlines() if re.search(r"rtl|bidi|RTL",l)][:14])
from reportlab.platypus import Table,SimpleDocTemplate
from reportlab.lib.pagesizes import A6
from reportlab.pdfbase.pdfmetrics import registerFont
from reportlab.pdfbase.ttfonts import TTFont
registerFont(TTFont("Amiri","Amiri-Regular.ttf"))
import arabic_reshaper; from bidi.algorithm import get_display as g
s=[("FONT",(0,0),(-1,-1),"Amiri",14),("GRID",(0,0),(-1,-1),.5,"black"),("ALIGN",(0,0),(-1,-1),"RIGHT")]
R=[["المنتج","السعر"],["قهوة","1,250.00"]]; a=lambda x:g(arabic_reshaper.reshape(x))
SimpleDocTemplate("t-table.pdf",pagesize=A6).build([Table([[a(c) for c in r] for r in R],style=s),Table([[a(c) for c in r[::-1]] for r in R],style=s,spaceBefore=20)])
