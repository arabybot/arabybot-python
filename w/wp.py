import weasyprint; from weasyprint import HTML
print("weasyprint", weasyprint.__version__)
H='''<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>@page{size:420pt 420pt;margin:20pt}@font-face{font-family:Plex;src:url(IBMPlexSansArabic-Regular.ttf)}@font-face{font-family:Plex;font-weight:700;src:url(IBMPlexSansArabic-Bold.ttf)}body{font:14pt/1.7 Plex}table{width:100%;border-collapse:collapse}th,td{border:.5pt solid #000;padding:4pt;text-align:start}p.j{text-align:justify}</style>
<p class=j>السعر 1,500 جنيه (بخصم 20%) يوم 27/12/2026، والدفع عن طريق WhatsApp أو نقدًا عند الاستلام، ونرسل لك رسالة عند خروج المندوب.</p><p>iPhone 17 متوفر الآن في فرع القاهرة.</p><p>قيمة الطلب <b>1,500 جنيه</b> فقط</p><table><tr><th>المنتج<th>الكمية<th>السعر</tr><tr><td>قهوة عربية<td>2<td>1,250.00</tr></table><ol start=10><li>البند العاشر</li></ol></html>'''
HTML(string=H,base_url="w/").write_pdf("../out/s/wp.pdf")
try:
    from xhtml2pdf import pisa; import xhtml2pdf; print("xhtml2pdf", xhtml2pdf.__version__)
    with open("../out/s/x2p.pdf","wb") as f: print("x2p err", pisa.CreatePDF(H.replace("IBM","w/IBM").replace("<html lang","<pdf:language name='arabic'/><html lang"),dest=f).err)
except Exception as e: print("x2p", repr(e)[:300])
