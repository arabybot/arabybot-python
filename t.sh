. ./common.sh; sudo apt-get update -qq
for p in gnuplot-nox poppler-utils librsvg2-bin locales; do sudo apt-get install -y -qq $p >/dev/null 2>&1 || echo "no $p"; done
sudo locale-gen ar_EG.UTF-8 >/dev/null 2>&1; locale -a | grep -i ar_; gnuplot --version; gnuplot -e 'set term' 2>&1 | grep -oE '^ +[a-z0-9]+' | tr -d ' ' | tr '\n' ' '; echo
for f in *.gp; do echo "== $f"; gnuplot $f 2>&1 | head -5; done; mv *.png *.svg *.pdf $O/s/ 2>/dev/null
cd $O/s; for f in *.pdf; do pdftoppm -r 90 -png $f ${f%.pdf}-pdf; done; for f in *.svg; do google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=800,500 --screenshot=${f%.svg}-svg.png file://$PWD/$f >/dev/null 2>&1; done
cd $W; curl -sL -m 90 -o gm.tar.xz https://downloads.sourceforge.net/project/graphicsmagick/graphicsmagick/1.3.50/GraphicsMagick-1.3.50.tar.xz; tar xf gm.tar.xz; grep -nE 'FT_Load_Glyph|FT_Get_Char_Index|EncodeUnicode|FT_Get_Kerning|for \(i=0; i < length' GraphicsMagick-1.3.50/magick/annotate.c | head; ls $O/s | tr '\n' ' '; true
