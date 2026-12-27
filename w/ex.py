from fpdf import FPDF

pdf = FPDF()
pdf.add_page()
pdf.add_font("naskh", fname="test/text_shaping/NotoNaskhArabic-Regular.ttf")
pdf.set_font("naskh", size=14)
pdf.set_text_shaping(True)
pdf.write_html("<p>السعر 1,500 جنيه يوم 27/12/2026، والدفع عن طريق WhatsApp.</p>")
pdf.output("arabic.pdf")
