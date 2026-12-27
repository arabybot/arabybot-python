export O=$PWD/../out; mkdir -p $O/s
sudo apt-get install -y poppler-utils >/dev/null 2>&1; . /dev/null
python3 -m venv v; . v/bin/activate; B=https://raw.githubusercontent.com
echo "== plain extras"; pip install --dry-run "reportlab[bidi]" 2>&1 | grep -iE 'rlbidi|would install|warning|error' | head; echo "== with --only 5.2.0"; pip install --dry-run "reportlab[bidi]==5.2.0" 2>&1 | grep -iE 'rlbidi|would|error' | head -4
echo "== shaping extra"; pip install --dry-run "reportlab[shaping]" 2>&1 | grep -iE 'would' 
pip -q install reportlab arabic-reshaper python-bidi fonttools
curl -sL -o n.ttf "$B/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf"; curl -sL -o a.ttf "$B/google/fonts/main/ofl/amiri/Amiri-Regular.ttf"; curl -sL -o c.ttf "$B/google/fonts/main/ofl/cairo/Cairo%5Bslnt%2Cwght%5D.ttf"; ls -la *.ttf | cut -c20-80
python w/rl2.py; cd $O/s; for f in *.pdf; do pdftoppm -r 80 -png $f ${f%.pdf}; done; ls; true
