. ./common.sh; sudo apt-get update >/dev/null 2>&1; for q in poppler-utils php-gd php-mbstring php-xml; do sudo apt-get install -y $q >/dev/null 2>&1; done; S=$O/s
composer require -q --no-interaction dompdf/dompdf 2>&1 | tail -2; php p.php dompdf 2>&1 | tail -1; ( cd g; go mod init x >/dev/null 2>&1; go mod tidy >/dev/null 2>&1; go run . 2>&1 | tail -3 )
npm init -y >/dev/null; for p in "satori @resvg/resvg-js" "pdf-lib @pdf-lib/fontkit"; do npm i --no-audit --no-fund $p >/dev/null 2>&1; done; node n2.mjs satori_rtl 2>&1 | tail -2; node n2.mjs pdf-lib_wrap 2>&1 | tail -2
sudo gem install prawn matrix >/dev/null 2>&1; ruby -e 'require "prawn"; t=File.read("t.txt").strip; Prawn::Document.generate(ENV["O"]+"/s/prawn.pdf",page_size:[560,60],margin:6){ font "Amiri.ttf"; text t,size:22 }' 2>&1 | tail -1
cd $S; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls | tr '\n' ' '; true
