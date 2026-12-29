<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Message;

/**
 * Phone numbers and variables in the form WhatsApp takes them.
 */
final class Text
{
    private const LONGEST = 900;

    /**
     * WhatsApp refuses a variable that is empty, or has a line break, a tab or more than four spaces in a row.
     */
    public static function variable(string $text): string
    {
        // Contao keeps what visitors type with entities in it, and a phone shows them as they are.
        $text = html_entity_decode($text, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
        $text = trim((string) preg_replace('/[\s\p{Cc}]+/u', ' ', mb_scrub($text, 'UTF-8')));

        if ('' === $text) {
            return '-';
        }

        return mb_strlen($text) > self::LONGEST ? rtrim(mb_substr($text, 0, self::LONGEST - 1)).'…' : $text;
    }

    /**
     * The number with its country code first and nothing but digits, or null when it is not one.
     */
    public static function phone(string $text, string $country = ''): string|null
    {
        $text = trim(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8'));

        // Phones set to Arabic or Persian type these digits.
        $text = strtr($text, array_combine(mb_str_split('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'), str_split('01234567890123456789')));

        // "+49 (0) 30 1234" is how many German sites write it: that zero is not dialled after the country code.
        $text = (string) preg_replace('/^((?:\+|00)[\d\s]+)\(0\)/', '$1', $text);

        if (!preg_match('~^\+?[\d\s()./-]+$~', $text)) {
            return null;
        }

        $digits = (string) preg_replace('/\D+/', '', $text);

        if (str_starts_with($digits, '00')) {
            $digits = substr($digits, 2);
        } elseif ('+' !== $text[0] && str_starts_with($digits, '0') && '' !== ($country = (string) preg_replace('/\D+/', '', $country))) {
            $digits = $country.substr($digits, 1);
        }

        return preg_match('/^[1-9]\d{7,14}$/', $digits) ? $digits : null;
    }

    /**
     * For the system log: enough to find the number, not enough to call it.
     */
    public static function mask(string $phone): string
    {
        return substr($phone, 0, 4).'…'.substr($phone, -2);
    }
}
