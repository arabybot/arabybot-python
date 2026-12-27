from fpdf import FPDF
def new(font="plex", d=None):
    p=FPDF(format=(150,110)); p.add_page(); p.add_font("plex","","w/IBMPlexSansArabic-Regular.ttf"); p.add_font("plex","B","w/IBMPlexSansArabic-Bold.ttf"); p.set_font("plex",size=16); p.set_text_shaping(True,direction=d); return p
rec=[]
p=new()
r=p._render_styled_text_line
def f(line,*a,**k):
    rec.append([(("".join(x.characters)),x.font_style,x.fragment_direction.value,round(x.get_width(),2),round(x.get_width()-0,2)) for x in line.get_ordered_fragments()]); return r(line,*a,**k)
p._render_styled_text_line=f
p.write_html("<p>فقرة قصيرة فيها <b>كلمة عريضة</b> ورقم 1,500.</p>")
p.multi_cell(0,9,"فقرة قصيرة فيها **كلمة عريضة** ورقم 1,500.",markdown=True,new_x="LMARGIN",new_y="NEXT")
p.multi_cell(0,9,"فقرة قصيرة فيها كلمة عريضة ورقم 1,500.",new_x="LMARGIN",new_y="NEXT")
p.multi_cell(0,9,"ها كل **كل** ها **ها** ها",markdown=True,new_x="LMARGIN",new_y="NEXT")
for x in rec: print(x)
from fpdf.line_break import Fragment
p.output("../out/s/b.pdf")
