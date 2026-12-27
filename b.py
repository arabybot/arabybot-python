import os; from bokeh.plotting import figure; from bokeh.io import save,output_file
T=open('t.txt',encoding='utf8').read().strip(); out=os.environ['O']+'/s/'
for n,s in (('bokeh','%s'),('bokeh_rle','\u202b%s\u202c')):
    p=figure(width=1000,height=160,toolbar_location=None); p.text([0],[0],[s%T],text_font='Amiri',text_font_size='40px',text_align='center'); p.axis.visible=False; p.grid.visible=False; p.outline_line_color=None
    output_file(n+'.html'); save(p); os.system(f'google-chrome --headless=new --no-sandbox --window-size=1000,180 --virtual-time-budget=6000 --screenshot={out}{n}.png file://$PWD/{n}.html >/dev/null 2>&1')
