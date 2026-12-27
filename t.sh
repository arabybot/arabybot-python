export O=$PWD/../out; mkdir -p $O/s; brew install imagemagick-full librsvg >/dev/null 2>&1; M=$(brew --prefix imagemagick-full)/bin/magick; $M -version | grep Deleg; which rsvg-convert
cat > a.svg <<'E'
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700"><rect width="1000" height="700" fill="#F7F3E8"/><rect x="30" y="30" width="940" height="640" fill="none" stroke="#8A6D3B" stroke-width="6"/>
<text x="500" y="190" text-anchor="middle" font-family="Geeza Pro" font-size="84" fill="#3B2F1A">شهادة شكر</text><text x="500" y="330" text-anchor="middle" direction="rtl" font-family="Geeza Pro" font-size="40" fill="#3B2F1A">إلى هبة الله محمود، بتاريخ 27 ديسمبر 2026.</text></svg>
E
$M a.svg $O/s/a-full.png; $M rsvg:a.svg $O/s/a-rsvg.png; rsvg-convert a.svg -o $O/s/a-conv.png; $M -list format | grep -i svg
$M -size 1000x700 gradient:'#224466-#88AACC' photo.jpg
cat > n.svg <<'E'
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="200"><text x="500" y="120" text-anchor="middle" direction="rtl" font-family="Geeza Pro" font-size="64" fill="white">أهلًا بكم في المعرض</text></svg>
E
$M photo.jpg \( -background none n.svg \) -gravity center -composite $O/s/b-full.png
brew install imagemagick >/dev/null 2>&1; m=$(brew --prefix imagemagick)/bin/magick; $m a.svg $O/s/a-plain.png; $m -list format | grep -i svg; ls -la $O/s
