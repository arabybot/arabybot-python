export O=$PWD/../out; mkdir -p $O/s $O/v; sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq fonts-noto-core >/dev/null 2>&1; F=$(fc-match -f '%{file}' 'Noto Sans Arabic'); echo "font $F"; mkdir w; cp "$F" w/ar.ttf; cp $(fc-match -f '%{file}' 'Noto Sans') w/la.ttf; ls -la w
cat > w/in.sh <<'E'
cd /w; n=$1; M=magick; command -v magick >/dev/null || M=convert; $M -version > /o/v/$n.txt 2>&1; echo "== $n: $(head -1 /o/v/$n.txt | cut -c1-60) | raqm: $(grep -ciw raqm /o/v/$n.txt) pango: $(grep -ciw 'pangocairo\|pango' /o/v/$n.txt)"
c="-background white -fill black -font ar.ttf -pointsize 40"
$M $c label:"مرحبا بكم" /o/s/$n-1label.png 2>&1 | head -2
$M $c -direction right-to-left label:"مرحبا بكم" /o/s/$n-2dir.png 2>&1 | head -2
$M $c -direction right-to-left label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." /o/s/$n-3num.png 2>&1 | head -2
$M $c label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." /o/s/$n-3nodir.png 2>&1 | head -2
$M $c -size 420x -direction right-to-left caption:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." /o/s/$n-4cap.png 2>&1 | head -2
$M $c -size 420x -gravity east -direction right-to-left caption:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." /o/s/$n-5capeast.png 2>&1 | head -2
$M $c -size 420x caption:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." /o/s/$n-5capno.png 2>&1 | head -2
$M -size 420x90 xc:white $c -direction right-to-left -gravity east -annotate +10+0 "شهادة شكر" /o/s/$n-6anneast.png 2>&1 | head -2
$M -size 420x90 xc:white $c -direction right-to-left -gravity west -annotate +10+0 "شهادة شكر" /o/s/$n-6annwest.png 2>&1 | head -2
$M -size 420x90 xc:white $c -direction right-to-left -annotate +10+60 "شهادة شكر" /o/s/$n-6annnone.png 2>&1 | head -2
$M -size 420x90 xc:white $c -direction right-to-left -gravity center -annotate 0 "شهادة شكر" /o/s/$n-6anncenter.png 2>&1 | head -2
$M -size 420x90 xc:white $c -direction right-to-left -gravity center -draw "text 0,0 'شهادة شكر'" /o/s/$n-7draw.png 2>&1 | head -2
$M $c label:"مُحَمَّد لا إله" /o/s/$n-8marks.png 2>&1 | head -2
$M $c -direction right-to-left label:"خصم 20% على iPhone 17 Pro اليوم" /o/s/$n-9mix.png 2>&1 | head -2
$M $c -kerning 3 label:"مرحبا بكم" /o/s/$n-akern.png 2>&1 | head -2
$M -background white -size 420x -font "Noto Sans Arabic" -pointsize 30 pango:"أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً." /o/s/$n-pango.png 2>&1 | head -2
E
r(){ timeout 240 docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o "$2" -c "($3) >/dev/null 2>&1; sh /w/in.sh $1" 2>&1 | tail -24; }
A='export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y imagemagick fonts-noto-core'
r ubuntu2204 ubuntu:22.04 "$A"; r ubuntu2404 ubuntu:24.04 "$A"; r ubuntu2604 ubuntu:26.04 "$A"; r debian12 debian:12 "$A"; r debian13 debian:13 "$A"
r alpine alpine:edge 'apk add imagemagick font-noto-arabic imagemagick-pango imagemagick-raw imagemagick-heic'; r fedora fedora:latest 'dnf install -y ImageMagick google-noto-sans-arabic-fonts'; r arch archlinux:latest 'pacman -Sy --noconfirm imagemagick noto-fonts libraqm pango'; r alma9 almalinux:9 'dnf install -y epel-release; dnf install -y ImageMagick google-noto-sans-arabic-fonts'
r dpokidov dpokidov/imagemagick:latest 'true'
curl -sfL -o mg https://imagemagick.org/archive/binaries/magick && chmod +x mg && ./mg --appimage-extract >/dev/null 2>&1; ls | head; mkdir -p bin; printf '#!/bin/sh\nexec %s/squashfs-root/AppRun "$@"\n' $PWD > bin/magick; chmod +x bin/magick; sudo ln -sfn $PWD/w /w; sudo ln -sfn $O /o; PATH=$PWD/bin:$PATH sh /w/in.sh appimage 2>&1 | tail -20
ls $O/s | wc -l
