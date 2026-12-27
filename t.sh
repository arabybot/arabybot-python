. ./common.sh; python3 -m venv v; . v/bin/activate; python --version
pip -q install pillow opencv-python-headless pygame-ce matplotlib plotly kaleido altair vl-convert-python bokeh wordcloud pymupdf fpdf2 uharfbuzz reportlab weasyprint xhtml2pdf borb 2>&1 | tail -3
for p in pycairo skia-python PySide6; do pip -q install $p 2>&1 | tail -1 | cut -c1-200; done
dpkg -l | grep -E 'fribidi|libraqm|harfbuzz0b' | awk '{print $2,$3}'
one(){ timeout 90 python c.py $1 2>&1 | grep -vE 'Deprecat|warn' | tail -4 | cut -c1-260; }
ls /usr/lib/x86_64-linux-gnu/libfribidi* 2>&1 | head -2
FB=$(ls /usr/lib/x86_64-linux-gnu/libfribidi.so.0* 2>/dev/null | head -9); mkdir -p /tmp/fb; for f in $FB; do sudo mv $f /tmp/fb/; done; one pillow_nofribidi; for f in /tmp/fb/*; do [ -e "$f" ] && sudo mv $f /usr/lib/x86_64-linux-gnu/; done
sudo apt-get install -y poppler-utils libfribidi0 libpangoft2-1.0-0 libharfbuzz-subset0 libcairo2-dev pkg-config libegl1 libgl1 >/dev/null 2>&1; pip -q install pycairo 2>&1 | tail -1 | cut -c1-200
for k in pillow pillow_basic opencv opencv_ttf pygame pygame_dir pycairo skia matplotlib plotly altair bokeh wordcloud pymupdf_text pymupdf_html fpdf2 fpdf2_plain reportlab weasyprint xhtml2pdf borb pyside; do echo "-- $k"; one $k; done
cd $O/s; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls; true
