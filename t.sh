. ./common.sh
sudo apt-get update -qq
for p in graphicsmagick pango1.0-tools libfreetype-dev libpng-dev zlib1g-dev libjpeg-dev libltdl-dev; do sudo apt-get install -y -qq $p >/dev/null 2>&1 || echo "no $p"; done
F=$PWD/Amiri.ttf; S=$O/s
for u in https://downloads.sourceforge.net/project/graphicsmagick/graphicsmagick/1.3.50/GraphicsMagick-1.3.50.tar.xz http://ftp.icm.edu.pl/pub/unix/graphics/GraphicsMagick/1.3/GraphicsMagick-1.3.50.tar.xz; do curl -sL -m 90 -o gm.tar.xz $u; [ $(stat -c %s gm.tar.xz) -gt 3000000 ] && break; done
ls -la gm.tar.xz; tar xf gm.tar.xz; ( cd GraphicsMagick-1.3.50 && ./configure --prefix=$PWD/../new --with-quantum-depth=16 --without-x --disable-openmp >conf.log 2>&1; make -j4 >make.log 2>&1; make install >/dev/null 2>&1 )
for v in old:gm new:$PWD/new/bin/gm; do n=${v%%:*}; G=${v#*:}; echo "== $n"; $G version | head -1; $G version | grep -iE 'freetype|raqm|pango|harfbuzz'
 $G convert -size 1000x110 xc:white -font $F -pointsize 44 -fill black -draw "text 20,70 '$T'" $S/$n-draw.png 2>&1 | tail -1
 $G convert -size 1000x110 xc:white -font $F -pointsize 44 -fill black -gravity center -annotate 0 "$T" $S/$n-annotate.png 2>&1 | tail -1
 $G convert -font $F -pointsize 44 label:"$T" $S/$n-label.png 2>&1 | tail -1
 pango-view --no-display --font='Amiri 33' --background=transparent --foreground=black --margin=10 -t "$T" -o text.png 2>&1 | tail -1
 $G convert -size 1000x160 gradient:'#cfe3d8-#ffffff' photo.png
 $G composite -gravity center text.png photo.png $S/$n-pango.png 2>&1 | tail -1; done
grep -rliE 'raqm|harfbuzz|fribidi' GraphicsMagick-1.3.50/magick GraphicsMagick-1.3.50/configure.ac | head; ls -la $S; true
