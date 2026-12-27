import glob
from fpdf import FPDF
A="Amiri-Regular.ttf"; T="السعر 1,500 جنيه يوم 27/12/2026، والدفع عن طريق WhatsApp."
def new(font=A,**k):
    p=FPDF(format=(130,40)); p.add_page(); p.set_margin(6); p.set_y(6); p.add_font("f","",font); p.add_font("f","B",font); p.set_font("f",size=13)
    if k: p.set_text_shaping(True,direction="rtl")
    return p
p=new(); p.multi_cell(0,9,T,align="R"); p.output("x-noshape.pdf")
p=new(s=1); p.multi_cell(0,9,T,align="R"); p.output("x-ok.pdf")
p=new(s=1); p.write_html("<p align='right'>"+T+"</p>"); p.output("x-html.pdf")
p=new("NotoHinted.ttf",s=1); p.multi_cell(0,9,T,align="R"); p.output("x-font.pdf")
