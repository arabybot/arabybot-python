from fpdf import FPDF

rows = [
    ("المنتج", "الكمية", "السعر"),
    ("قهوة عربية", "2", "1,250.00"),
    ("سماعة Bluetooth", "1", "480.50"),
    ("الإجمالي", "", "1,730.50"),
]

pdf = FPDF(format="A5")
pdf.add_page()
pdf.add_font("Amiri", "", "Amiri-Regular.ttf")
pdf.add_font("Amiri", "B", "Amiri-Bold.ttf")
pdf.set_text_shaping(True, direction="rtl")

def write(text, size=13, style=""):
    pdf.set_font("Amiri", style, size)
    pdf.multi_cell(0, size * 0.6, text, align="R", new_x="LMARGIN", new_y="NEXT")

write("فاتورة رقم 1042", 20, "B")
write("التاريخ: 27/12/2026، والتسليم قبل الساعة 10:30.")
pdf.ln(4)
with pdf.table(text_align="RIGHT", col_widths=(2, 1, 3)) as table:
    for row in rows:
        table.row(row[::-1])
pdf.ln(4)
write("شكرًا لك. للاستفسار راسلنا على WhatsApp، وستجد الأسعار شاملة الضريبة (14%).")
pdf.output("invoice.pdf")
