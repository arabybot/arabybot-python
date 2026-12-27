from weasyprint import HTML

html = """<!doctype html>
<html lang="ar" dir="rtl">
<meta charset="utf-8">
<style>
  @page { size: A5; margin: 10mm }
  @font-face { font-family: Amiri; src: url(Amiri-Regular.ttf) }
  @font-face { font-family: Amiri; src: url(Amiri-Bold.ttf); font-weight: bold }
  body { font: 13pt/1.6 Amiri }
  h1 { font-size: 20pt; margin: 0 }
  table { width: 100%; border-collapse: collapse }
  th, td { border: 1px solid; padding: 2pt 6pt; text-align: start }
</style>
<h1>فاتورة رقم 1042</h1>
<p>التاريخ: 27/12/2026، والتسليم قبل الساعة 10:30.</p>
<table>
  <tr><th>المنتج</th><th>الكمية</th><th>السعر</th></tr>
  <tr><td>قهوة عربية</td><td>2</td><td>1,250.00</td></tr>
  <tr><td>سماعة Bluetooth</td><td>1</td><td>480.50</td></tr>
  <tr><th>الإجمالي</th><th></th><th>1,730.50</th></tr>
</table>
<p>شكرًا لك. للاستفسار راسلنا على WhatsApp، وستجد الأسعار شاملة الضريبة (14%).</p>
</html>"""

HTML(string=html, base_url=".").write_pdf("invoice.pdf")
