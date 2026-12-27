export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w
sudo apt-get install -y poppler-utils >/dev/null 2>&1
git clone -q --depth 1 https://github.com/py-pdf/fpdf2 r; python3 -m venv v; . v/bin/activate; pip -q install ./r uharfbuzz 2>&1|tail -1; pip -q uninstall -y fpdf2; (cd r; git apply --exclude='test/*' $W/fix.patch); export PYTHONPATH=$PWD/r
python w/b.py; pdftoppm -r 200 -png $O/s/b.pdf $O/s/b; true
