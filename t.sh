. ./common.sh; sudo apt-get install -y poppler-utils libpangoft2-1.0-0 libharfbuzz-subset0 >/dev/null 2>&1; npm init -y >/dev/null; npm i --no-audit --no-fund jspdf bidi-js pdfkit >/dev/null 2>&1; node n3.mjs 2>&1 | tail -4
python3 -m venv v; . v/bin/activate; pip -q install xhtml2pdf 2>&1 | tail -1
python - <<'P'
import os
from xhtml2pdf import pisa
T=open('t.txt',encoding='utf-8').read(); O=os.environ['O']+'/s/'
pisa.CreatePDF(f'<html><head><style>@page{{size:420pt 120pt;margin:6pt}}@font-face{{font-family:A;src:url(Amiri.ttf)}}body{{font-family:A;font-size:20pt}}</style></head><body><pdf:language name="arabic"/><p>{T}</p></body></html>',dest=open(O+'xhtml2pdf_ar.pdf','wb'),encoding='utf-8')
P
cd $O/s; for f in *.pdf; do pdftoppm -r 110 -singlefile -png $f ${f%.pdf}; done; ls; true
