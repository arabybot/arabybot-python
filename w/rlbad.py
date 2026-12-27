import arabic_reshaper
from bidi.algorithm import get_display
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A5
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase.pdfmetrics import registerFont
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate
registerFont(TTFont("Amiri", "Amiri-Regular.ttf"))
text = ("التاريخ: 27/12/2026، والتسليم قبل الساعة 10:30. شكرًا لك. للاستفسار "
        "راسلنا على WhatsApp، وستجد الأسعار شاملة الضريبة (14%).")
SimpleDocTemplate("invoice.pdf", pagesize=A5, leftMargin=24, rightMargin=24, topMargin=30).build([Paragraph(get_display(arabic_reshaper.reshape(text)), ParagraphStyle("x", fontName="Amiri", fontSize=13, leading=22, alignment=TA_RIGHT))])
