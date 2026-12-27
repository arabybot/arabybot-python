<?php
$n=$argv[1]; $f='/w/IBMPlexSansArabic-Regular.ttf'; $t='فاتورة رقم 125 بمبلغ 1,500 جنيه.'; $m='iPhone 17 متوفر الآن بخصم 20%.';
echo "== $n PHP ",PHP_VERSION,"\n";
if (extension_loaded('gd') && function_exists('imagettftext')) { echo '  gd ',gd_info()['GD Version'],"\n";
  foreach ([[1,$t],[2,$m]] as [$k,$s]) { $i=imagecreatetruecolor(700,80); imagefill($i,0,0,0xffffff); imagettftext($i,30,0,10,55,0,$f,$s); imagepng($i,"/o/s/$n-gd$k.png"); }
  if (is_file('/w/ar/src/Arabic.php')) { require '/w/ar/src/Arabic.php'; try { $A=new \ArPHP\I18N\Arabic(); foreach ([[1,$t],[2,$m]] as [$k,$s]) { $i=imagecreatetruecolor(700,80); imagefill($i,0,0,0xffffff); imagettftext($i,30,0,10,55,0,$f,$A->utf8Glyphs($s,80,false)); imagepng($i,"/o/s/$n-ar$k.png"); } } catch (\Throwable $e) { echo '  ar ',$e->getMessage(),"\n"; } }
} else echo "  no gd text\n";
if (extension_loaded('imagick')) { $v=Imagick::getVersion()['versionString']; $o=Imagick::getConfigureOptions('DELEGATES'); echo '  ',substr($v,0,34),' raqm:',(int)str_contains(json_encode($o),'raqm'),' pango:',count(Imagick::queryFormats('PANGO')),"\n";
  foreach ([[1,$t],[2,$m]] as [$k,$s]) { $im=new Imagick(); $im->newImage(700,80,'white'); $d=new ImagickDraw(); $d->setFont($f); $d->setFontSize(40); if ($k==2) $d->setTextDirection(Imagick::DIRECTION_RIGHT_TO_LEFT); if ($k==2) { $d->setGravity(Imagick::GRAVITY_EAST); $im->annotateImage($d,10,0,0,$s); } else $im->annotateImage($d,10,55,0,$s); $im->setImageFormat('png'); $im->writeImage("/o/s/$n-im$k.png"); }
  try { $im=new Imagick(); $im->setBackgroundColor(new ImagickPixel('white')); $im->setFont('IBM Plex Sans Arabic'); $im->setPointSize(30); $im->newPseudoImage(700,0,'pango:'.$t); $im->setImageFormat('png'); $im->writeImage("/o/s/$n-pg1.png"); echo "  pango written\n"; } catch (\Throwable $e) { echo '  pango: ',$e->getMessage(),"\n"; }
} else echo "  no imagick\n";
