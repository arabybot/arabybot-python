. ./common.sh; sudo apt-get install -y poppler-utils >/dev/null 2>&1; node --version; npm init -y >/dev/null
for p in sharp canvas @napi-rs/canvas skia-canvas pdfkit jspdf pdf-lib @pdf-lib/fontkit pdfmake "react @react-pdf/renderer" "satori @resvg/resvg-js"; do timeout 200 npm i --no-audit --no-fund $p 2>&1 | grep -iE 'err' | head -2 | cut -c1-200; done
for k in sharp sharp_text canvas napi-canvas skia-canvas pdfkit pdfkit_wrap jspdf jspdf_plex pdf-lib pdfmake react-pdf satori resvg; do echo "-- $k"; timeout 90 node n.mjs $k 2>&1 | tail -4 | cut -c1-260; done
echo "<body style='margin:0;font:44px Amiri;padding:20px;background:#fff'>$T" > c.html; google-chrome --version; google-chrome --headless=new --no-sandbox --window-size=1000,110 --screenshot=$O/s/chrome.png file://$PWD/c.html >/dev/null 2>&1
cd $O/s; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls; true
