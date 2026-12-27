export O=$PWD/../out; mkdir -p $O/s
r(){ timeout 260 docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o "$2" -c "($3) >/dev/null 2>&1; sh /w/r.sh $1" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; }
A='export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y imagemagick fonts-noto-core fontconfig'
r ubuntu2404 ubuntu:24.04 "$A"; r ubuntu2604 ubuntu:26.04 "$A"; r debian13 debian:13 "$A"; r alpine alpine:edge 'apk add imagemagick font-noto-arabic imagemagick-pango fontconfig'; r fedora fedora:latest 'dnf install -y ImageMagick google-noto-sans-arabic-fonts google-noto-sans-arabic-vf-fonts fontconfig'
r alma9 almalinux:9 'dnf install -y epel-release; dnf install -y ImageMagick google-noto-sans-arabic-fonts google-noto-sans-arabic-vf-fonts fontconfig; dnf list installed | grep -i magick > /o/alma.txt'; cat $O/alma.txt
curl -s https://api.github.com/repos/ImageMagick/ImageMagick/releases/latest | grep browser_download | grep -i appimage; U=$(curl -s https://api.github.com/repos/ImageMagick/ImageMagick/releases/latest | grep browser_download | grep -i appimage | grep -i gcc | head -1 | cut -d'"' -f4); curl -sfL -o mg "$U"; ls -la mg; chmod +x mg; ./mg --appimage-extract >/dev/null 2>&1; ls | head -20; ls squashfs-root | head -5; ./squashfs-root/AppRun -version; file mg; true

cat > w/x.sh <<'E2'
cd /w; M=magick; F=$(fc-match -f '%{file}' "Noto Sans Arabic:style=Regular"); L="iPhone 17 متوفر الآن بخصم 20%."
$M -size 760x90 xc:white -font "$F" -pointsize 40 -gravity east -annotate +10+0 "$L" /o/s/x-ann-nodir.png; $M -size 760x90 xc:white -font "$F" -pointsize 40 -gravity east -direction right-to-left -annotate +10+0 "$L" /o/s/x-ann-dir.png
$M -background white -font "$F" -pointsize 40 label:"$L" /o/s/x-lab-nodir.png; $M -size 760x90 xc:white -font "$F" -pointsize 40 -direction right-to-left -gravity east -annotate +10+0 "$L" -trim +repage /o/s/x-trim.png
E2
r2(){ docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o fedora:latest -c "(dnf install -y ImageMagick google-noto-sans-arabic-fonts google-noto-sans-fonts fontconfig) >/dev/null 2>&1; sh /w/x.sh" 2>&1 | tail -5; }; r2; true
