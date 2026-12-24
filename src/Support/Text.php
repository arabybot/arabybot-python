<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

namespace ArabyBot\Plugin\System\ArabybotChat\Support;

\defined('_JEXEC') or die;

/**
 * Phone numbers and message texts as WhatsApp takes them.
 */
final class Text
{
    private const LONGEST = 700;

    /** The country code first and digits only, or null when it is not a full number. */
    public static function phone(string $written): ?string
    {
        // Arabic and Persian digits are what many phones type.
        $number = strtr(trim($written), array_combine(
            mb_str_split('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'),
            str_split('01234567890123456789')
        ));

        if (preg_match('/\pL/u', $number) !== 0) {
            return null;
        }

        $number = preg_replace('/^00/', '', (string) preg_replace('/\D+/', '', $number));

        return preg_match('/^[1-9]\d{7,14}$/', (string) $number) ? $number : null;
    }

    /** Several numbers, separated by commas or lines. @return string[] */
    public static function phones(string $written): array
    {
        return array_values(array_unique(array_filter(array_map([self::class, 'phone'], preg_split('/[,;\n]+/', $written) ?: []))));
    }

    /** WhatsApp refuses a template variable that is empty, or has line breaks, tabs or long gaps. */
    public static function line(string $text): string
    {
        $text = trim((string) preg_replace('/[\s\p{Cc}]+/u', ' ', $text));
        $text = mb_strlen($text) > self::LONGEST ? rtrim(mb_substr($text, 0, self::LONGEST - 1)) . '…' : $text;

        return $text === '' ? '-' : $text;
    }

    /** A phone number for the log: enough to find it, not enough to call it. */
    public static function mask(string $phone): string
    {
        return substr($phone, 0, 4) . '…' . substr($phone, -3);
    }
}
