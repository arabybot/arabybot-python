from fpdf import FPDF

pdf = FPDF()
pdf.add_page()
pdf.add_font("naskh", style="", fname="NotoNaskhArabic-Regular.ttf")
pdf.add_font("naskh", style="B", fname="NotoNaskhArabic-Bold.ttf")
pdf.set_font("naskh", size=14)
pdf.set_text_shaping(True, direction="rtl")

pdf.multi_cell(
    0,
    9,
    "طلبك رقم 1,500 جاهز، ويصلك يوم 27/12/2026 الساعة 10:30 (بخصم 20%).",
    align="R",
    new_x="LMARGIN",
    new_y="NEXT",
)

rows = (
    ("المنتج", "الكمية", "السعر"),
    ("قهوة عربية", "2", "1,250.00"),
    ("شاي أخضر", "10", "480.50"),
)
col_widths = (3, 1, 2)
with pdf.table(text_align="RIGHT", col_widths=col_widths[::-1]) as table:
    for row in rows:
        table.row(row[::-1])

pdf.output("arabic.pdf")
