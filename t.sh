export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w; B=https://raw.githubusercontent.com
sudo apt-get install -y poppler-utils imagemagick >/dev/null 2>&1
python3 -m venv v; . v/bin/activate; pip -q install fpdf2 uharfbuzz weasyprint reportlab arabic-reshaper python-bidi 2>&1|tail -1; pip list 2>/dev/null | grep -iE 'fpdf|harfbuzz|reportlab|weasy|bidi|reshaper'
curl -sL -o Amiri-Regular.ttf "$B/google/fonts/main/ofl/amiri/Amiri-Regular.ttf"; curl -sL -o Amiri-Bold.ttf "$B/google/fonts/main/ofl/amiri/Amiri-Bold.ttf"; curl -sL -o NotoHinted.ttf "$B/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf"
for x in fp wp rl rlbad; do python $W/$x.py 2>&1 | tail -5; mv invoice.pdf $O/s/$x.pdf; done; python $W/extra.py 2>&1 | sort | uniq -c | tail; mv x-*.pdf $O/s/
cd $O/s; for f in *.pdf; do pdftoppm -r 165 -singlefile -png $f ${f%.pdf}; echo "$f $(pdftotext $f - | tr '\n' ' ' | cut -c1-150)"; done; true
