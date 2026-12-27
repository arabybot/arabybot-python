. ./common.sh; sudo apt-get install -y poppler-utils libfribidi0 >/dev/null 2>&1; python3 -m venv v; . v/bin/activate; for p in "matplotlib pymupdf reportlab borb"; do pip -q install $p 2>&1 | tail -1; done
for k in matplotlib pymupdf_text reportlab borb; do echo "-- $k"; timeout 90 python c.py $k 2>&1 | grep -vE 'Deprecat|warn' | tail -3 | cut -c1-200; done
npm init -y >/dev/null; for p in canvas jspdf "satori @resvg/resvg-js"; do timeout 200 npm i --no-audit --no-fund $p 2>&1 | grep -iE 'err' | head -2; done
for k in canvas satori jspdf_sym; do echo "-- $k"; timeout 60 node n.mjs $k 2>&1 | tail -2 | cut -c1-200; done; timeout 60 node n2.mjs satori_rtl 2>&1 | tail -2 | cut -c1-200
cat > c.html <<H
<!DOCTYPE html><meta charset=utf-8><body style="margin:0;background:#fff"><canvas id=a width=1000 height=110></canvas><script>document.fonts.load('44px Amiri').then(()=>{const x=a.getContext('2d');x.font='44px Amiri';x.fillText('$T',20,70)})</script>
H
google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=1000,200 --screenshot=$O/s/chrome_canvas.png file://$PWD/c.html >/dev/null 2>&1
cd $O/s; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls | tr '\n' ' '; true
