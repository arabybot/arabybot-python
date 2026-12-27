import fpdf, sys
from fpdf import FPDF
print("fpdf2", fpdf.__version__, sys.version.split()[0])
P1 = "أهلاً بك في متجرنا. طلبك رقم 1,500 جاهز للتسليم يوم 27/12/2026 الساعة 10:30، وقيمته 2,350.75 جنيهًا (شاملة خصم 20%). يمكنك متابعة الطلب من تطبيق WhatsApp أو من موقعنا، ونرسل لك رسالة عند خروج المندوب."
P2 = "iPhone 17 متوفر الآن في فرع القاهرة، والسعر ثابت حتى نهاية الشهر."
ROWS = [["المنتج", "الكمية", "السعر"], ["قهوة عربية", "2", "1,250.00"], ["شاي أخضر Lipton", "10", "480.50"], ["الإجمالي", "", "1,730.50"]]
def new(**k):
    p = FPDF(); p.add_page()
    p.add_font("plex", "", "w/IBMPlexSansArabic-Regular.ttf"); p.add_font("plex", "B", "w/IBMPlexSansArabic-Bold.ttf")
    p.set_font("plex", size=14)
    if k.get("shape", True): p.set_text_shaping(True, direction=k.get("d"))
    return p
def cap(p, s):
    p.set_text_shaping(True, direction="ltr"); p.set_font("plex", size=9); p.set_text_color(200, 0, 0); p.cell(0, 7, s, new_x="LMARGIN", new_y="NEXT", align="L"); p.set_text_color(0); p.set_font("plex", size=14)
def go(name, d):
    p = new(d=d)
    def c(s): cap(p, s); p.set_text_shaping(True, direction=d)
    c("cell(0, 9, text)"); p.cell(0, 9, P2, new_x="LMARGIN", new_y="NEXT")
    c("multi_cell(0, 8, text)  default"); p.multi_cell(0, 8, P1, new_x="LMARGIN", new_y="NEXT")
    c("multi_cell(0, 8, text, align=R)"); p.multi_cell(0, 8, P1, align="R", new_x="LMARGIN", new_y="NEXT")
    c("multi_cell markdown"); p.multi_cell(0, 8, "قيمة الطلب **1,500 جنيه** فقط، والتوصيل **مجاني** داخل القاهرة.", markdown=True, align="R", new_x="LMARGIN", new_y="NEXT")
    c("write() in three pieces"); p.write(8, "الجزء الأول ثم "); p.set_font(style="B"); p.write(8, "جزء عريض "); p.set_font(style=""); p.write(8, "ثم الجزء الأخير من الجملة."); p.ln(10)
    c("table()")
    with p.table() as t:
        for r in ROWS:
            row = t.row()
            for x in r: row.cell(x)
    p.ln(4); c("write_html"); 
    try: p.write_html("<h2>عنوان الفقرة</h2><p>فقرة قصيرة فيها <b>كلمة عريضة</b> ورقم 1,500.</p><ul><li>أول بند</li><li>ثاني بند</li></ul><ol><li>الأولى</li><li>الثانية</li></ol>")
    except Exception as e: p.cell(0, 8, "ERR " + repr(e)[:90])
    p.output(name)
go("../out/s/auto.pdf", None); go("../out/s/rtl.pdf", "rtl")
p = new(shape=False); p.multi_cell(0, 8, P1); p.output("../out/s/noshape.pdf")
p = new(d="rtl")
with p.text_columns(ncols=2, gutter=8, text_align="J") as c: c.write(P1 + "\n\n" + P2)
p.output("../out/s/cols.pdf")
