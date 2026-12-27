export O=$PWD/../out; mkdir -p $O/s
sudo apt-get install -y poppler-utils >/dev/null 2>&1
python3 -m venv v; ./v/bin/pip -q install "git+https://github.com/py-pdf/fpdf2" uharfbuzz 2>&1 | tail -2; ./v/bin/pip list 2>/dev/null | grep -iE 'fpdf|harfbuzz|fonttools'
./v/bin/python w/a.py; cd $O/s; for f in *.pdf; do pdftoppm -r 80 -png $f ${f%.pdf}; done; pdftotext -layout rtl.pdf - | head -60; ls; true
