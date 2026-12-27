<?php
error_reporting(E_ALL); ini_set('display_errors','1'); $n=$argv[1]; require '/w/lib.php'; echo "== $n PHP ",PHP_VERSION,' imagick ',phpversion('imagick'),"\n";
foreach (['card_imagick'=>'card','paragraph'=>'par','with_pango'=>'pango'] as $f=>$k) { try { $f("/o/s/$n-$k.png"); echo "  $k ok\n"; } catch (\Throwable $e) { echo "  $k: ",$e->getMessage(),"\n"; } }
if (is_file('/w/ar/src/Arabic.php')) { require '/w/ar/src/Arabic.php'; $i=imagecreatetruecolor(1000,760); imagefill($i,0,0,imagecolorallocate($i,0xF7,0xF3,0xE8)); $c=imagecolorallocate($i,0x1B,0x2A,0x41); $y=60;
 foreach (['فاتورة رقم 125 بمبلغ 1,500 جنيه.','الوزن 1.5 كجم، والسعر 1,250,000.75 جنيه','بتاريخ 27/12/2026 الساعة 10:30:15','خصم 20% حتى 5/1، ونسخة v2.5 (تجريبية)','من 5 إلى 10 أيام','صفحة 3 من 12','iPhone 17 متوفر الآن بخصم 20%','البريد: info@example.com'] as $s) { gd_right($i,30,960,$y,$c,'/w/IBMPlexSansArabic-Regular.ttf',$s); $y+=85; } imagepng($i,"/o/s/$n-gd.png"); echo "  gd ok\n"; }
