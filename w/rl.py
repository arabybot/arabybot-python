import reportlab, sys
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, Spacer
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.pdfgen import canvas
print("reportlab", reportlab.__version__)
T1="السعر 1,500 جنيه (بخصم 20%) يوم 27/12/2026، والدفع عن طريق WhatsApp أو نقدًا عند الاستلام، ونرسل لك رسالة عند خروج المندوب."
T2="iPhone 17 متوفر الآن في فرع القاهرة."
for shape in (0,1):
    n="plex%d"%shape
    try: pdfmetrics.registerFont(TTFont(n,"w/IBMPlexSansArabic-Regular.ttf",shapable=bool(shape))); pdfmetrics.registerFont(TTFont(n+"b","w/IBMPlexSansArabic-Bold.ttf",shapable=bool(shape))); pdfmetrics.registerFontFamily(n,normal=n,bold=n+"b",italic=n,boldItalic=n+"b")
    except TypeError as e: print("no shapable", e); continue
    for wrap in (None,"RTL"):
        out="../out/s/rl-%d-%s.pdf"%(shape,wrap)
        try:
            st=ParagraphStyle("a",fontName=n,fontSize=14,leading=24,wordWrap=wrap,alignment=TA_RIGHT,shaping=shape)
            d=SimpleDocTemplate(out,pagesize=(420,420),leftMargin=20,rightMargin=20,topMargin=20)
            P=lambda t: Paragraph(t,st)
            fl=[P(T1),Spacer(1,8),P(T2),Spacer(1,8),P("قيمة الطلب <b>1,500 جنيه</b> فقط"),Spacer(1,8),Table([[P(x) for x in r] for r in (["السعر","الكمية","المنتج"],["1,250.00","2","قهوة عربية"])],style=[("GRID",(0,0),(-1,-1),.5,"black")])]
            d.build(fl); print("ok",out)
        except Exception as e: print("ERR",out,repr(e)[:300])
    c=canvas.Canvas("../out/s/rlc-%d.pdf"%shape,pagesize=(420,120)); c.setFont(n,14)
    for i,kw in enumerate(({},{"direction":"RTL"},{"direction":"RTL","shaping":True})):
        try: c.drawRightString(400,90-i*30,T2+" 1,500",**kw)
        except Exception as e: print("ERR drawRightString",shape,kw,repr(e)[:160])
    c.save()
