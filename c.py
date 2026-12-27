import sys,os
T=open('t.txt',encoding='utf-8').read(); F='Amiri.ttf'; O=os.environ['O']+'/s/'; k=sys.argv[1]; out=O+k
def v(m): 
    import importlib.metadata as i; print(k,i.version(m))
if k in('pillow','pillow_nofribidi','pillow_basic'):
    from PIL import Image,ImageDraw,ImageFont,features; v('pillow'); print(k,'raqm',features.check('raqm'),'fribidi',features.version('fribidi'),features.version('raqm'))
    im=Image.new('RGB',(900,110),'white'); f=ImageFont.truetype(F,44,**({'layout_engine':ImageFont.Layout.BASIC} if k=='pillow_basic' else {})); ImageDraw.Draw(im).text((20,20),T,font=f,fill='black'); im.save(out+'.png')
elif k=='opencv':
    import cv2,numpy as np; v('opencv-python-headless'); im=np.full((110,1300,3),255,np.uint8); cv2.putText(im,T,(10,70),cv2.FONT_HERSHEY_SIMPLEX,1,(0,0,0),2); cv2.imwrite(out+'.png',im)
elif k=='opencv_ttf':
    import cv2,numpy as np; print([x for x in dir(cv2) if 'ont' in x][:30]); im=np.full((110,1300,3),255,np.uint8); f=cv2.FontFace(F); cv2.putText(im,T,(10,70),(0,0,0),f,44); cv2.imwrite(out+'.png',im)
elif k in('pygame','pygame_dir'):
    os.environ['SDL_VIDEODRIVER']='dummy'; import pygame; v('pygame-ce'); pygame.init(); f=pygame.font.Font(F,44)
    if k=='pygame_dir': f.set_direction(pygame.DIRECTION_RTL); f.set_script('Arab')
    pygame.image.save(f.render(T,True,'black','white'),out+'.png')
elif k=='pycairo':
    import cairo; v('pycairo'); s=cairo.ImageSurface(cairo.FORMAT_RGB24,1000,110); c=cairo.Context(s); c.set_source_rgb(1,1,1); c.paint(); c.set_source_rgb(0,0,0); c.select_font_face('Amiri'); c.set_font_size(44); c.move_to(20,70); c.show_text(T); s.write_to_png(out+'.png')
elif k=='skia':
    import skia; v('skia-python'); s=skia.Surface(1000,110); c=s.getCanvas(); c.clear(skia.ColorWHITE); c.drawString(T,20,70,skia.Font(skia.Typeface.MakeFromFile(F),44),skia.Paint(Color=skia.ColorBLACK,AntiAlias=True)); s.makeImageSnapshot().save(out+'.png',skia.kPNG)
elif k=='matplotlib':
    import matplotlib; matplotlib.use('agg'); import matplotlib.pyplot as p; v('matplotlib'); from matplotlib import font_manager as fm; fm.fontManager.addfont(F); f=p.figure(figsize=(6,.8)); f.text(.03,.4,T,fontname='Amiri',fontsize=26); f.savefig(out+'.png',dpi=150)
elif k=='plotly':
    import plotly.graph_objects as go; v('plotly'); v('kaleido'); f=go.Figure(); f.add_annotation(text=T,showarrow=False,font=dict(size=40,family='Amiri')); f.update_layout(width=1000,height=160,margin=dict(l=0,r=0,t=0,b=0)).update_xaxes(visible=False).update_yaxes(visible=False); f.write_image(out+'.png')
elif k=='altair':
    import altair as a,pandas as pd; v('altair'); v('vl-convert-python'); a.Chart(pd.DataFrame({'t':[T]})).mark_text(fontSize=40,font='Amiri').encode(text='t').properties(width=900,height=90).save(out+'.png')
elif k=='bokeh':
    from bokeh.plotting import figure; from bokeh.io import export_svg,save,output_file; v('bokeh'); p=figure(width=1000,height=160); p.text([0],[0],[T],text_font='Amiri',text_font_size='40px',text_align='center'); output_file('bk.html'); save(p); os.system(f'google-chrome --headless=new --no-sandbox --window-size=1000,160 --virtual-time-budget=6000 --screenshot={out}.png file://$PWD/bk.html >/dev/null 2>&1')
elif k=='wordcloud':
    from wordcloud import WordCloud; v('wordcloud'); WordCloud(font_path=F,width=900,height=300,background_color='white',color_func=lambda *a,**x:'black').generate_from_frequencies({'السعر':5,'جنيه':4,'خصم':3,'WhatsApp':2,'العربية':4}).to_file(out+'.png')
elif k=='pymupdf_text':
    import pymupdf; v('pymupdf'); d=pymupdf.open(); p=d.new_page(width=420,height=60); p.insert_text((10,38),T,fontname='am',fontfile=F,fontsize=22); d.save(out+'.pdf')
elif k=='pymupdf_html':
    import pymupdf; d=pymupdf.open(); p=d.new_page(width=420,height=60); p.insert_htmlbox((10,8,410,55),f'<p dir="rtl" style="font-size:22px">{T}</p>'); d.save(out+'.pdf')
elif k=='fpdf2': 
    from fpdf import FPDF; v('fpdf2'); p=FPDF(format=(150,30)); p.add_page(); p.add_font('A','',F); p.set_font('A',size=22); p.set_text_shaping(True); p.cell(0,8,T); p.output(out+'.pdf')
elif k=='fpdf2_plain': 
    from fpdf import FPDF; p=FPDF(format=(150,30)); p.add_page(); p.add_font('A','',F); p.set_font('A',size=22); p.cell(0,8,T); p.output(out+'.pdf')
elif k=='reportlab':
    from reportlab.pdfgen.canvas import Canvas; from reportlab.pdfbase.pdfmetrics import registerFont; from reportlab.pdfbase.ttfonts import TTFont; v('reportlab'); registerFont(TTFont('A',F)); c=Canvas(out+'.pdf',pagesize=(420,60)); c.setFont('A',22); c.drawString(10,20,T); c.save()
elif k=='weasyprint':
    from weasyprint import HTML; v('weasyprint'); HTML(string=f'<style>@page{{size:420pt 60pt;margin:6pt}}body{{font:22pt Amiri;margin:0}}</style><p dir=rtl style="margin:0">{T}').write_pdf(out+'.pdf')
elif k=='xhtml2pdf':
    from xhtml2pdf import pisa; v('xhtml2pdf'); pisa.CreatePDF(f'<html><head><style>@page{{size:420pt 60pt;margin:6pt}}@font-face{{font-family:A;src:url({F})}}body{{font-family:A;font-size:22pt}}</style></head><body>{T}</body></html>',dest=open(out+'.pdf','wb'),encoding='utf-8')
elif k=='borb':
    v('borb'); import borb.pdf as b,pathlib; print([x for x in dir(b) if 'ont' in x][:12])
    d=b.Document(); p=b.Page(width_in_points=500,height_in_points=100); d.append_page(p); l=b.SingleColumnLayout(p); f=(b.TrueTypeFont.from_file(pathlib.Path(F)) if hasattr(b,'TrueTypeFont') else b.Font); l.append_layout_element(b.Paragraph(T,font=f,font_size=16)); b.PDF.write(what=d,where_to=out+'.pdf')
elif k=='pyside':
    os.environ['QT_QPA_PLATFORM']='offscreen'; from PySide6.QtGui import QGuiApplication,QImage,QPainter,QFont,QFontDatabase; v('PySide6'); a=QGuiApplication([]); QFontDatabase.addApplicationFont(F); m=QImage(1000,110,QImage.Format_RGB32); m.fill(0xffffffff); p=QPainter(m); g=QFont('Amiri'); g.setPixelSize(44); p.setFont(g); p.drawText(20,70,T); p.end(); m.save(out+'.png')
