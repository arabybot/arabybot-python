export O=$PWD/../out; mkdir -p $O/s; W=$PWD
sudo apt-get install -y poppler-utils >/dev/null 2>&1
python3 -m venv v; . v/bin/activate; pip -q install fpdf2 uharfbuzz reportlab arabic-reshaper python-bidi 2>&1|tail -1
curl -sL -o Amiri-Regular.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Regular.ttf"
python $W/q.py 2>&1 | tail -20; for f in t-*.pdf; do pdftoppm -r 110 -singlefile -png $f $O/s/${f%.pdf}; done; true
