import arabic_reshaper
from bidi.algorithm import get_display
from reportlab.lib.pagesizes import A5
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

registerFont(TTFont("Amiri", "Amiri-Regular.ttf"))
reshaper = arabic_reshaper.ArabicReshaper({"delete_harakat": False})

def arabic(text):
    return get_display(reshaper.reshape(text), base_dir="R")

def arabic_lines(text, font, size, width):
    line = ""
    for word in text.split():
        longer = f"{line} {word}".strip()
        if line and stringWidth(arabic(longer), font, size) > width:
            yield arabic(line)
            line = word
        else:
            line = longer
    yield arabic(line)

text = ("التاريخ: 27/12/2026، والتسليم قبل الساعة 10:30. شكرًا لك. للاستفسار "
        "راسلنا على WhatsApp، وستجد الأسعار شاملة الضريبة (14%).")

width, height = A5
canvas = Canvas("invoice.pdf", pagesize=A5)
canvas.setFont("Amiri", 13)
y = height - 50
for line in arabic_lines(text, "Amiri", 13, width - 60):
    canvas.drawRightString(width - 30, y, line)
    y -= 22
canvas.save()
