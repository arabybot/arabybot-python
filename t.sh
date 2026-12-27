export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w; B=https://raw.githubusercontent.com
sudo apt-get install -y poppler-utils qpdf fonts-noto-core >/dev/null 2>&1
git clone -q https://github.com/py-pdf/fpdf2 r; python3 -m venv v; . v/bin/activate; cd r
pip -q install ".[dev,test,docs]" -r contributors/requirements.txt arabic-reshaper python-bidi 2>&1 | tail -3
git apply $W/ar.patch && echo applied; cp tutorial/notebook.ipynb docs/; python -m mkdocs build > $O/mk.txt 2>&1; tail -1 $O/mk.txt; grep -n -i 'Tutorial-ar\|does not contain an anchor' $O/mk.txt | head; grep -o 'id=arabic-text' public/Tutorial-ar.html
(cd public; python3 -m http.server 8123 >/dev/null 2>&1 & echo $! > ../pid); sleep 2
google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=1280,12000 --screenshot=$O/s/doc.png http://127.0.0.1:8123/Tutorial-ar.html >/dev/null 2>&1; kill $(cat pid)
mkdir ../sec; cd ../sec; cp $W/sec.py $W/dbl.py .; for x in Regular Bold; do curl -sL -o Amiri-$x.ttf "$B/google/fonts/main/ofl/amiri/Amiri-$x.ttf"; done
pip -q install --force-reinstall fpdf2 uharfbuzz 2>&1 | tail -1; python sec.py; python dbl.py; for f in arabic dbl; do pdftoppm -r 80 -png $f.pdf $O/s/$f; done; true
