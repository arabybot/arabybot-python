<?php
// 1. Imagick with RAQM
function card_imagick(string $out): void {
    $font = __DIR__ . '/IBMPlexSansArabic-Regular.ttf';
    $image = new Imagick();
    $image->newImage(1000, 420, '#F7F3E8');

    $text = new ImagickDraw();
    $text->setFont($font);
    $text->setFillColor('#1B2A41');
    $text->setGravity(Imagick::GRAVITY_NORTHEAST);   // measured from the right edge
    $text->setFontSize(56);
    $image->annotateImage($text, 60, 50, 0, 'فاتورة رقم 125');
    $text->setFontSize(38);
    $image->annotateImage($text, 60, 170, 0, 'المبلغ 1,500 جنيه، بتاريخ 27/12/2026');

    // A line that begins with an English word needs the direction
    $text->setTextDirection(Imagick::DIRECTION_RIGHT_TO_LEFT);
    $image->annotateImage($text, 60, 260, 0, 'iPhone 17 متوفر الآن بخصم 20%');
    $image->writeImage($out);
}
// 2. a paragraph
function paragraph(string $out): void {
    $box = new Imagick();
    $box->setBackgroundColor('#F7F3E8');
    $box->setFont(__DIR__ . '/IBMPlexSansArabic-Regular.ttf');
    $box->setPointSize(36);
    $box->setGravity(Imagick::GRAVITY_NORTHEAST);
    $box->newPseudoImage(620, 400, 'caption:تبدأ الدورة يوم السبت في التاسعة صباحًا، ومدتها ثلاث ساعات، والعدد محدود.');
    $box->trimImage(0);
    $box->writeImage($out);
}
// 3. Pango, where RAQM is missing
function with_pango(string $out): void {
    $line = "\u{200F}" . htmlspecialchars('iPhone 17 متوفر الآن بخصم 20%، والسعر 1,500 جنيه', ENT_XML1);
    $layer = new Imagick();
    $layer->setBackgroundColor('transparent');
    $layer->newPseudoImage(880, 200, 'pango:<span font="IBM Plex Sans Arabic 28" foreground="#1B2A41">' . $line . '</span>');

    $image = new Imagick();
    $image->newImage(1000, 200, '#F7F3E8');
    $image->compositeImage($layer, Imagick::COMPOSITE_OVER, 60, 60);
    $image->writeImage($out);
}
// 4. GD with Ar-PHP
function arabic_for_gd(string $text): string {
    static $arabic;
    $arabic ??= new \ArPHP\I18N\Arabic();
    $glyphs = $arabic->utf8Glyphs($text, 500, false, true);

    // 1,500 comes back as 500,1 and 10:30 as 30:10: put the parts in order again
    return preg_replace_callback('~(?<![\w.,:/])\d+(?:[.,:/]\d+)+(?!\w)~', static function (array $m): string {
        preg_match_all('~\d+|\D~', $m[0], $parts);
        return implode('', array_reverse($parts[0]));
    }, $glyphs);
}
function gd_right(GdImage $image, float $size, int $right, int $y, int $color, string $font, string $text): void {
    $text = arabic_for_gd($text);
    $box = imagettfbbox($size, 0, $font, $text);
    imagettftext($image, $size, 0, $right - $box[2], $y, $color, $font, $text);
}
