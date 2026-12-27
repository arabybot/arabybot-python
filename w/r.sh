cd /w; n=$1; M=magick; command -v magick >/dev/null || M=convert; mkdir -p /o/s; A="Noto Sans Arabic"; F=$(fc-match -f '%{file}' "Noto Sans Arabic:style=Regular"); echo "== $n $($M -version | head -1 | cut -c10-40) raqm $($M -version | grep -cw raqm) font $F"
$M -size 1000x700 gradient:'#F7F3E8-#EADFC3' -fill none -stroke '#8A6D3B' -strokewidth 6 -draw 'rectangle 30,30 969,669' /o/s/$n-card.png
C=/o/s/$n-card.png
t(){ k=$1; shift; "$@" 2>&1 | head -2 | sed "s/^/   [$k] /"; [ -s /o/s/$n-$k.png ] && echo "   $k ok $($M identify -format '%wx%h' /o/s/$n-$k.png 2>/dev/null || identify -format '%wx%h' /o/s/$n-$k.png)" || echo "   $k NOTHING"; }
t a1 $M $C \( -background none -fill '#3B2F1A' -font "$A" -pointsize 60 pango:"شهادة شكر" \) -gravity north -geometry +0+110 -composite /o/s/$n-a1.png
t a2 $M $C -font "$F" -pointsize 80 -fill '#3B2F1A' -gravity north -annotate +0+110 "شهادة شكر" /o/s/$n-a2.png
t b1 $M $C \( -background none -fill '#3B2F1A' -font "$A" -pointsize 24 -size 760x -gravity center pango:"تتقدم إدارة المدرسة بالشكر إلى ولي الأمر على حضوره اجتماع 12 ديسمبر ومتابعته المستمرة، وتتمنى لأبنائه دوام النجاح." \) -gravity center -geometry +0+40 -composite /o/s/$n-b1.png
t b2 $M $C \( -background none -fill '#3B2F1A' -font "$F" -pointsize 34 -size 760x -gravity center caption:"تتقدم إدارة المدرسة بالشكر إلى ولي الأمر على حضوره اجتماع 12 ديسمبر ومتابعته المستمرة، وتتمنى لأبنائه دوام النجاح." \) -gravity center -geometry +0+40 -composite /o/s/$n-b2.png
t b3 $M -background white -font "$F" -pointsize 34 -size 760x -gravity east caption:"تتقدم إدارة المدرسة بالشكر إلى ولي الأمر على حضوره اجتماع 12 ديسمبر ومتابعته المستمرة، وتتمنى لأبنائه دوام النجاح." /o/s/$n-b3.png
t b4 $M -background white -font "$A" -pointsize 24 -size 760x pango:"iPhone 17 متوفر الآن بخصم 20% حتى نهاية الشهر، والتوصيل مجاني داخل القاهرة." /o/s/$n-b4.png
t b5 $M -background white -font "$A" -pointsize 24 -size 760x -define pango:align=right pango:"iPhone 17 متوفر الآن بخصم 20% حتى نهاية الشهر، والتوصيل مجاني داخل القاهرة." /o/s/$n-b5.png
t b6 $M -background white -font "$A" -pointsize 24 -size 760x -direction right-to-left pango:"iPhone 17 متوفر الآن بخصم 20% حتى نهاية الشهر، والتوصيل مجاني داخل القاهرة." /o/s/$n-b6.png
printf 'مرحبا بكم' > /tmp/t.txt; t c1 $M -background white -font "$F" -pointsize 40 label:@/tmp/t.txt /o/s/$n-c1.png; t c2 $M -background white -font "$A" -pointsize 30 pango:@/tmp/t.txt /o/s/$n-c2.png
t d1 $M -background white -font "$A" -pointsize 30 pango:"شركة النور & أولاده" /o/s/$n-d1.png; t d2 $M -background white -font "$A" -pointsize 30 -define pango:markup=false pango:"شركة النور & أولاده" /o/s/$n-d2.png; t d3 $M -background white -font "$A" -pointsize 30 pango:"شركة النور &amp; أولاده" /o/s/$n-d3.png
t e1 $M -background white -font "$F" -pointsize 30 pango:"خط بمسار ملف" /o/s/$n-e1.png; t e2 $M -background white -font "$A Bold" -pointsize 30 pango:"خط عريض Bold" /o/s/$n-e2.png; t e3 $M -background white -font "$A" -pointsize 30 pango:'<b>عريض</b> و<span foreground="#B00020">أحمر</span>' /o/s/$n-e3.png
t g1 $M $C \( -background none -fill '#3B2F1A' -font "$A" -pointsize 48 -size 800x -gravity center -define pango:markup=false pango:"د. هبة الله محمود & فريقها" \) -gravity center -composite /o/s/$n-g1.png
t h1 $M -background white -pointsize 40 label:"مرحبا" /o/s/$n-h1.png
$M -list font 2>/dev/null | grep -i arabic | head -2
