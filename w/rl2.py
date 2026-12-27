import reportlab, arabic_reshaper
from bidi.algorithm import get_display
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, Spacer
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.pdfgen import canvas
from fontTools.ttLib import TTFont as F
print("reportlab", reportlab.__version__)
for f in ("w/IBMPlexSansArabic-Regular.ttf","n.ttf","a.ttf","c.ttf"):
    try: c=F(f).getBestCmap(); print(f,"isolated/joined forms missing:",[hex(x) for x in range(0xFE8D,0xFEF5) if x not in c][:8], "lam-alef", 0xFEFB in c)
    except Exception as e: print(f,repr(e)[:80])
T1="السعر 1,500 جنيه (بخصم 20%) يوم 27/12/2026، والدفع عن طريق WhatsApp أو نقدًا عند الاستلام، ونرسل لك رسالة عند خروج المندوب."
S=lambda t: get_display(arabic_reshaper.reshape(t))
for name,f in (("plex","w/IBMPlexSansArabic-Regular.ttf"),("naskh","n.ttf"),("amiri","a.ttf")):
    try:
        pdfmetrics.registerFont(TTFont(name,f)); st=ParagraphStyle(name,fontName=name,fontSize=14,leading=24,alignment=TA_RIGHT)
        def wrap(t,w):
            from reportlab.pdfbase.pdfmetrics import stringWidth
            out,cur=[],""
            for x in t.split():
                n=(cur+" "+x).strip()
                if stringWidth(S(n),name,14)>w and cur: out.append(cur); cur=x
                else: cur=n
            return "<br/>".join(S(l) for l in out+[cur])
        SimpleDocTemplate("../out/s/r2-%s.pdf"%name,pagesize=(420,420),leftMargin=20,rightMargin=20,topMargin=20).build([Paragraph(S(T1),st),Spacer(1,14),Paragraph(wrap(T1,370),st),Spacer(1,14),Table([[S(x) for x in r][::-1] for r in (["المنتج","الكمية","السعر"],["قهوة عربية","2","1,250.00"])],style=[("GRID",(0,0),(-1,-1),.5,"black"),("FONT",(0,0),(-1,-1),name,14),("ALIGN",(0,0),(-1,-1),"RIGHT"),("BOTTOMPADDING",(0,0),(-1,-1),8)])])
    except Exception as e: print("ERR",name,repr(e)[:300])
