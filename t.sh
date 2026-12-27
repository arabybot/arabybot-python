export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w
sudo apt-get install -y poppler-utils qpdf ghostscript swig >/dev/null 2>&1
git clone -q https://github.com/py-pdf/fpdf2 r; cd r; git checkout -q 428c7574da534b8ece7755d684f9e783066526bc
python3 -m venv ../v; . ../v/bin/activate; pip -q install ".[dev,test]" 2>&1 | tail -3; pip -q uninstall -y fpdf2 >/dev/null; export PYTHONPATH=$PWD
git apply $W/fix.patch
sed -i 's/tcols_bidirectional_html.pdf", tmp_path)/tcols_bidirectional_html.pdf", tmp_path, generate=True)/' test/text_region/test_text_columns.py
python -m pytest -q test/text_region -k bidirectional_html 2>&1 | tail -3
git checkout -q test/text_region/test_text_columns.py; git apply --include='test/*' $W/fix.patch
cp test/text_region/tcols_bidirectional_html.pdf $O/s/ref.pdf
echo "== new tests on the old code"; git stash -q -- fpdf; python -m pytest -q test/text_region -k 'bidirectional or after_right' 2>&1 | tail -25; git stash pop -q
echo "== new tests with the fix"; python -m pytest -q test/text_region 2>&1 | tail -30
echo "== whole suite"; timeout 1500 python -m pytest -q -n auto test 2>&1 | tail -25 || true
echo "== style"; black --check fpdf test/text_region 2>&1 | tail -4; pylint fpdf/text_region.py fpdf/fpdf.py test/text_region/test_text_columns.py 2>&1 | tail -12; mypy 2>&1 | tail -4; pyright fpdf/text_region.py 2>&1 | tail -4
cd ..; python w/a.py; cd $O/s; for f in *.pdf; do pdftoppm -r 80 -png $f ${f%.pdf}; done; ls; true
