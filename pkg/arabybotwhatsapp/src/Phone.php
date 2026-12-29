<?php
/**
 * ArabyBot WhatsApp for PrestaShop. Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
 * It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 *
 * @author    ArabyBot <support@arabybot.com>
 * @copyright 2026 ArabyBot
 * @license   https://www.gnu.org/licenses/gpl-3.0.html GPL-3.0-or-later
 */

namespace ArabyBot\PrestaShop;

if (!defined('_PS_VERSION_') && !defined('ABWA_TEST')) {
    exit;
}

/**
 * A customer's number as WhatsApp wants it: the calling code and the number, digits only. A store keeps a number as it was
 * typed; the country of the order fills in the calling code.
 */
class Phone
{
    /** Calling code of each country. */
    const CODES = [
        'AC' => 247, 'AD' => 376, 'AE' => 971, 'AF' => 93, 'AG' => 1, 'AI' => 1, 'AL' => 355, 'AM' => 374, 'AO' => 244, 'AR' => 54, 'AS' => 1, 'AT' => 43, 'AU' => 61, 'AW' => 297, 'AX' => 358, 'AZ' => 994,
        'BA' => 387, 'BB' => 1, 'BD' => 880, 'BE' => 32, 'BF' => 226, 'BG' => 359, 'BH' => 973, 'BI' => 257, 'BJ' => 229, 'BL' => 590, 'BM' => 1, 'BN' => 673, 'BO' => 591, 'BQ' => 599, 'BR' => 55, 'BS' => 1, 'BT' => 975, 'BW' => 267, 'BY' => 375, 'BZ' => 501,
        'CA' => 1, 'CC' => 61, 'CD' => 243, 'CF' => 236, 'CG' => 242, 'CH' => 41, 'CI' => 225, 'CK' => 682, 'CL' => 56, 'CM' => 237, 'CN' => 86, 'CO' => 57, 'CR' => 506, 'CU' => 53, 'CV' => 238, 'CW' => 599, 'CX' => 61, 'CY' => 357, 'CZ' => 420,
        'DE' => 49, 'DJ' => 253, 'DK' => 45, 'DM' => 1, 'DO' => 1, 'DZ' => 213, 'EC' => 593, 'EE' => 372, 'EG' => 20, 'EH' => 212, 'ER' => 291, 'ES' => 34, 'ET' => 251, 'FI' => 358, 'FJ' => 679, 'FK' => 500, 'FM' => 691, 'FO' => 298, 'FR' => 33,
        'GA' => 241, 'GB' => 44, 'GD' => 1, 'GE' => 995, 'GF' => 594, 'GG' => 44, 'GH' => 233, 'GI' => 350, 'GL' => 299, 'GM' => 220, 'GN' => 224, 'GP' => 590, 'GQ' => 240, 'GR' => 30, 'GT' => 502, 'GU' => 1, 'GW' => 245, 'GY' => 592,
        'HK' => 852, 'HN' => 504, 'HR' => 385, 'HT' => 509, 'HU' => 36, 'ID' => 62, 'IE' => 353, 'IL' => 972, 'IM' => 44, 'IN' => 91, 'IO' => 246, 'IQ' => 964, 'IR' => 98, 'IS' => 354, 'IT' => 39, 'JE' => 44, 'JM' => 1, 'JO' => 962, 'JP' => 81,
        'KE' => 254, 'KG' => 996, 'KH' => 855, 'KI' => 686, 'KM' => 269, 'KN' => 1, 'KP' => 850, 'KR' => 82, 'KW' => 965, 'KY' => 1, 'KZ' => 7, 'LA' => 856, 'LB' => 961, 'LC' => 1, 'LI' => 423, 'LK' => 94, 'LR' => 231, 'LS' => 266, 'LT' => 370, 'LU' => 352, 'LV' => 371, 'LY' => 218,
        'MA' => 212, 'MC' => 377, 'MD' => 373, 'ME' => 382, 'MF' => 590, 'MG' => 261, 'MH' => 692, 'MK' => 389, 'ML' => 223, 'MM' => 95, 'MN' => 976, 'MO' => 853, 'MP' => 1, 'MQ' => 596, 'MR' => 222, 'MS' => 1, 'MT' => 356, 'MU' => 230, 'MV' => 960, 'MW' => 265, 'MX' => 52, 'MY' => 60, 'MZ' => 258,
        'NA' => 264, 'NC' => 687, 'NE' => 227, 'NF' => 672, 'NG' => 234, 'NI' => 505, 'NL' => 31, 'NO' => 47, 'NP' => 977, 'NR' => 674, 'NU' => 683, 'NZ' => 64, 'OM' => 968, 'PA' => 507, 'PE' => 51, 'PF' => 689, 'PG' => 675, 'PH' => 63, 'PK' => 92, 'PL' => 48, 'PM' => 508, 'PR' => 1, 'PS' => 970, 'PT' => 351, 'PW' => 680, 'PY' => 595,
        'QA' => 974, 'RE' => 262, 'RO' => 40, 'RS' => 381, 'RU' => 7, 'RW' => 250, 'SA' => 966, 'SB' => 677, 'SC' => 248, 'SD' => 249, 'SE' => 46, 'SG' => 65, 'SH' => 290, 'SI' => 386, 'SJ' => 47, 'SK' => 421, 'SL' => 232, 'SM' => 378, 'SN' => 221, 'SO' => 252, 'SR' => 597, 'SS' => 211, 'ST' => 239, 'SV' => 503, 'SX' => 1, 'SY' => 963, 'SZ' => 268,
        'TA' => 290, 'TC' => 1, 'TD' => 235, 'TG' => 228, 'TH' => 66, 'TJ' => 992, 'TK' => 690, 'TL' => 670, 'TM' => 993, 'TN' => 216, 'TO' => 676, 'TR' => 90, 'TT' => 1, 'TV' => 688, 'TW' => 886, 'TZ' => 255, 'UA' => 380, 'UG' => 256, 'US' => 1, 'UY' => 598, 'UZ' => 998,
        'VA' => 39, 'VC' => 1, 'VE' => 58, 'VG' => 1, 'VI' => 1, 'VN' => 84, 'VU' => 678, 'WF' => 681, 'WS' => 685, 'XK' => 383, 'YE' => 967, 'YT' => 262, 'ZA' => 27, 'ZM' => 260, 'ZW' => 263,
    ];

    /** Countries whose numbers keep their first 0 abroad. */
    const KEEPS_ZERO = ['IT', 'SM', 'VA', 'CI', 'CG', 'BJ', 'GA'];

    /** Countries that dial something other than 0 before a number at home: the digits, and the length with them. */
    const TRUNK = ['RU' => ['8', 11], 'KZ' => ['8', 11], 'HU' => ['06', 11], 'LT' => ['8', 9], 'TM' => ['8', 9], 'BY' => ['80', 11]];

    /**
     * @param string|null $number As it was typed
     * @param string|null $country Two letters
     * @return string '' when it is not a phone number
     */
    public static function of($number, $country)
    {
        // Customers type Arabic-Indic and Persian digits too.
        $number = strtr(trim((string) $number), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9', '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9']);
        // "+33 (0)6 12..." : the 0 in brackets is only dialled at home.
        $number = (string) preg_replace('/^(\+|00)([^(]*)\(0\)/', '$1$2', $number);
        $digits = (string) preg_replace('/\D+/', '', $number);
        if ($digits === '' || preg_match('/[a-z]/i', $number)) {
            return '';
        }
        $country = strtoupper((string) $country);
        $code = (string) (self::CODES[$country] ?? '');
        if ($number[0] !== '+' && strpos($digits, '00') === 0) {
            $digits = substr($digits, 2);
        } elseif ($number[0] !== '+') {
            if ($code === '') {
                return '';
            }
            // Some people type the calling code without the plus sign.
            $whole = strpos($digits, $code) === 0 && strlen($digits) >= strlen($code) + 8 && ($code !== '1' || strlen($digits) === 11) && $digits[0] !== '0';
            if (isset(self::TRUNK[$country]) && strpos($digits, self::TRUNK[$country][0]) === 0 && strlen($digits) === self::TRUNK[$country][1]) {
                $digits = $code.substr($digits, strlen(self::TRUNK[$country][0]));
            } elseif ($country === 'AR' && preg_match('/^0?(?=\d{12}$)(11|[23]\d{2,3})15(\d{6,8})$/', $digits, $m)) {
                $digits = $code.'9'.$m[1].$m[2]; // A mobile is 15 after the area code at home, and 9 before it abroad.
            } elseif (!$whole) {
                $digits = $code.(in_array($country, self::KEEPS_ZERO, true) ? $digits : ltrim($digits, '0'));
            }
        }
        return strlen($digits) >= 8 && strlen($digits) <= 15 ? $digits : '';
    }
}
