export O=$PWD/../out; mkdir -p $O/s; brew install imagemagick >/dev/null 2>&1; magick -version; brew info imagemagick | head -12; brew info imagemagick-full 2>/dev/null | head -8
curl -sfL -o ar.ttf https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSansArabic/hinted/ttf/NotoSansArabic-Regular.ttf; ls -la ar.ttf
c="-background white -fill black -font ar.ttf -pointsize 40"
magick $c label:"مرحبا بكم" $O/s/m-1.png; magick $c -direction right-to-left label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." $O/s/m-3.png; magick $c label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." $O/s/m-3n.png
magick $c -size 420x -direction right-to-left caption:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." $O/s/m-4.png
magick -background white -size 420x -font "Geeza Pro" -pointsize 30 pango:"أهلًا بكم في المعرض، الدخول مجاني." $O/s/m-p.png
magick -background white -font /System/Library/Fonts/GeezaPro.ttc -pointsize 40 -direction right-to-left label:"مرحبا بكم" $O/s/m-geeza.png
brew install imagemagick-full >/dev/null 2>&1; P=$(brew --prefix imagemagick-full 2>/dev/null)/bin/magick; [ -x $P ] && { echo FULL; $P -version; $P $c label:"مرحبا بكم" $O/s/mf-1.png; $P $c -direction right-to-left label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." $O/s/mf-3.png; $P $c -size 420x -direction right-to-left caption:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." $O/s/mf-4.png; $P -background white -size 420x -font "Geeza Pro" -pointsize 30 pango:"أهلًا بكم في المعرض، الدخول مجاني." $O/s/mf-p.png; }; ls $O/s
