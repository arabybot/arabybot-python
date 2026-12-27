export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w
sudo apt-get install -y poppler-utils qpdf >/dev/null 2>&1
git clone -q https://github.com/py-pdf/fpdf2 r; python3 -m venv v; . v/bin/activate; cd r
pip -q install ".[dev,test,docs]" -r contributors/requirements.txt arabic-reshaper python-bidi 2>&1 | tail -3
git config user.name x; git config user.email x@x
echo "== black on master"; black --check fpdf test/text_region 2>&1 | tail -3
git checkout -q -b fix; git apply --exclude=CHANGELOG.md $W/fix.patch; black fpdf/text_region.py fpdf/fpdf.py test/text_region/test_text_columns.py 2>&1 | tail -3; cp test/text_region/test_text_columns.py $O/s/test_text_columns.py.txt; cp fpdf/text_region.py $O/s/text_region.py.txt; pylint fpdf/text_region.py fpdf/fpdf.py test/text_region/test_text_columns.py 2>&1 | tail -8
cd ../r; git stash -q; git checkout -q master 2>/dev/null || git checkout -q main; git apply $W/ar.patch && echo applied; cp tutorial/notebook.ipynb docs/; python -m mkdocs build > $O/mk.txt 2>&1; tail -5 $O/mk.txt; grep -n -i 'Tutorial-ar\|anchor' $O/mk.txt | head; ls public | grep Tutorial-ar
cp public/Tutorial-ar.html $O/s/ 2>/dev/null
(cd public; python3 -m http.server 8123 >/dev/null 2>&1 & echo $! > ../pid); sleep 2
google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=1280,12000 --screenshot=$O/s/doc.png http://127.0.0.1:8123/Tutorial-ar.html >/dev/null 2>&1; kill $(cat pid)
mkdir ../sec; cd ../sec; cp $W/sec.py $W/dbl.py .; curl -sL -o NotoNaskhArabic-Regular.ttf "https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf"; curl -sL -o NotoNaskhArabic-Bold.ttf "https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Bold.ttf"; ls -la *.ttf | cut -c20-90
pip -q install --force-reinstall fpdf2 uharfbuzz 2>&1 | tail -1; python sec.py; python dbl.py; for f in arabic dbl; do pdftoppm -r 80 -png $f.pdf $O/s/$f; done; true
