<?php

namespace App\Support;

final class Arabic
{
    private const LETTERS = [
        'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا',
        'ى' => 'ي', 'ئ' => 'ي',
        'ؤ' => 'و',
        'ة' => 'ه',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4',
        '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ];

    public static function plain(string $text): string
    {
        $text = strtr(mb_strtolower($text), self::LETTERS);

        // tatweel, vowel signs and the small alef
        return preg_replace('/[\x{0640}\x{064B}-\x{0652}\x{0670}]/u', '', $text);
    }
}
