export O=$PWD/../out; mkdir -p $O/s
sudo apt-get install -y poppler-utils libcairo2-dev pkg-config >/dev/null 2>&1
python3 -m venv v; . v/bin/activate; pip -q install fpdf2 uharfbuzz "reportlab[bidi,shaping]" weasyprint 2>&1 | tail -2; pip -q install xhtml2pdf 2>&1 | tail -2
pip list 2>/dev/null | grep -iE 'fpdf|harfbuzz|reportlab|rlbidi|weasy|xhtml|bidi|reshaper'
python w/a.py; python w/rl.py; python w/wp.py; cd $O/s; for f in *.pdf; do pdftoppm -r 80 -png $f ${f%.pdf}; done; for f in rl-1-RTL wp auto rtl; do echo "== $f"; pdftotext $f.pdf - | head -14; done; ls; true
