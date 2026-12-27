import arabic_reshaper; from bidi.algorithm import get_display; from fpdf import FPDF
p=FPDF(format=(150,60)); p.add_page(); p.add_font("n","","NotoNaskhArabic-Regular.ttf"); p.set_font("n",size=16); t="السعر 1,500 جنيه"
p.set_text_shaping(True); p.cell(0,10,get_display(arabic_reshaper.reshape(t)),new_x="LMARGIN",new_y="NEXT"); p.set_text_shaping(False); p.cell(0,10,get_display(arabic_reshaper.reshape(t)),new_x="LMARGIN",new_y="NEXT"); p.set_text_shaping(True); p.cell(0,10,t); p.output("dbl.pdf")
