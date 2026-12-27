import sys,os
T=open('t.txt',encoding='utf-8').read(); F='Amiri.ttf'; O=os.environ['O']+'/s/'; k=sys.argv[1]; out=O+k
RLE='\u202b'+T+'\u202c'; RLI='\u2067'+T+'\u2069'; R={'rle':RLE,'rli':RLI,'rlm':'\u200f'+T+'\u200f'}
if k=='pillow_rtl':
    from PIL import Image,ImageDraw,ImageFont
    im=Image.new('RGB',(900,110),'white'); ImageDraw.Draw(im).text((20,20),T,font=ImageFont.truetype(F,44),fill='black',direction='rtl',language='ar'); im.save(out+'.png')
elif k.startswith('opencv_'):
    import cv2,numpy as np; im=np.full((110,1000,3),255,np.uint8); cv2.putText(im,R[k[7:]],(10,70),(0,0,0),cv2.FontFace(F),40); cv2.imwrite(out+'.png',im)
elif k.startswith('opencvt'):
    import cv2,numpy as np; im=np.full((420,900,3),255,np.uint8); f=cv2.FontFace(F); y=50
    for s in ['(خصم 10%)','السعر (10%) اليوم','خصم 10% اليوم','السعر 1,500.','قال «نعم» [1] ثم','المدة 3-5 أيام','https://arabybot.com الرابط']: cv2.putText(im,s,(10,y),(0,0,0),f,40); y+=55
    cv2.imwrite(out+'.png',im)
elif k.startswith('plotly_'):
    import plotly.graph_objects as go; f=go.Figure(); f.add_annotation(text=R[k[7:]],showarrow=False,font=dict(size=40,family='Amiri')); f.update_layout(width=1000,height=160,margin=dict(l=0,r=0,t=0,b=0)).update_xaxes(visible=False).update_yaxes(visible=False); f.write_image(out+'.png')
elif k.startswith('altair'):
    import altair as a,pandas as pd; from importlib.metadata import version as v; print(v('altair'),v('vl-convert-python')); s=k[7:]; a.Chart(pd.DataFrame({'t':[R.get(s,T)]})).mark_text(fontSize=40,font='Amiri',**({'dir':'rtl'} if s=='dir' else {})).encode(text='t').properties(width=900,height=90).save(out+'.png')
elif k in('fpdf2','fpdf2_rtl'):
    from fpdf import FPDF; p=FPDF(unit='pt',format=(420,60)); p.set_margin(6); p.set_auto_page_break(False); p.add_page(); p.add_font('A','',F); p.set_font('A',size=22); p.set_text_shaping(True,**({'direction':'rtl'} if 'rtl' in k else {})); p.cell(0,40,T,align='R' if 'rtl' in k else 'L'); p.output(out+'.pdf')
elif k=='xhtml2pdf_ar':
    from xhtml2pdf import pisa; pisa.CreatePDF(f'<html><head><style>@page{{size:420pt 60pt;margin:6pt}}@font-face{{font-family:A;src:url({F})}}body{{font-family:A;font-size:22pt}}</style></head><body><pdf:language name="arabic"/><p>{T}</p></body></html>',dest=open(out+'.pdf','wb'),encoding='utf-8')
elif k=='skia_shaper':
    import skia; print([x for x in dir(skia) if 'hap' in x or 'aragraph' in x][:12])
elif k=='pangocairo':
    import gi; gi.require_version('Pango','1.0'); gi.require_version('PangoCairo','1.0'); from gi.repository import Pango,PangoCairo; import cairo; s=cairo.ImageSurface(cairo.FORMAT_RGB24,1000,110); c=cairo.Context(s); c.set_source_rgb(1,1,1); c.paint(); c.set_source_rgb(0,0,0); l=PangoCairo.create_layout(c); l.set_font_description(Pango.FontDescription('Amiri 33')); l.set_text(T,-1); c.move_to(20,10); PangoCairo.show_layout(c,l); s.write_to_png(out+'.png')
elif k=='recipe_pillow':
    import arabic_reshaper; from bidi.algorithm import get_display; from PIL import Image,ImageDraw,ImageFont; im=Image.new('RGB',(900,110),'white'); ImageDraw.Draw(im).text((20,20),get_display(arabic_reshaper.reshape(T)),font=ImageFont.truetype(F,44,layout_engine=ImageFont.Layout.BASIC),fill='black'); im.save(out+'.png')
elif k=='recipe_pygame':
    os.environ['SDL_VIDEODRIVER']='dummy'; import arabic_reshaper,pygame; from bidi.algorithm import get_display; pygame.init(); pygame.image.save(pygame.font.Font(F,44).render(get_display(arabic_reshaper.reshape(T)),True,'black','white'),out+'.png')
elif k=='recipe_borb':
    import arabic_reshaper,borb.pdf as b,pathlib; from bidi.algorithm import get_display; d=b.Document(); p=b.Page(width_in_points=500,height_in_points=100); d.append_page(p); l=b.SingleColumnLayout(p); l.append_layout_element(b.Paragraph(get_display(arabic_reshaper.reshape(T)),font=b.TrueTypeFont.from_file(pathlib.Path(F)),font_size=16)); b.PDF.write(what=d,where_to=out+'.pdf')
