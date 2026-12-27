export O=$PWD/../out; mkdir -p $O/s; W=$PWD/w
sudo apt-get install -y poppler-utils qpdf ghostscript swig >/dev/null 2>&1
git clone -q https://github.com/py-pdf/fpdf2 r; cd r; python3 -m venv ../v; . ../v/bin/activate; pip -q install ".[dev,test]" 2>&1 | tail -3; pip -q uninstall -y fpdf2 >/dev/null; export PYTHONPATH=$PWD
git log -1 --format='master %h %cd'
python $W/ex.py; pdftoppm -r 100 -png arabic.pdf $O/s/ex-master; git apply --check $W/fix.patch && git apply $W/fix.patch && echo applied; python $W/ex.py; pdftoppm -r 100 -png arabic.pdf $O/s/ex-fix
python -m pytest -q test/text_region 2>&1 | tail -1
timeout 700 python -m pytest -q -n auto test 2>&1 | tail -1
black --check fpdf test/text_region 2>&1 | tail -1; pylint fpdf/text_region.py fpdf/fpdf.py test/text_region/test_text_columns.py 2>&1 | tail -2; mypy 2>&1 | tail -1; pyright fpdf 2>&1 | tail -1; true
