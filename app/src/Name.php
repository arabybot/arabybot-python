<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** Domain names as registries know them: lower case, and "xn--…" for letters outside a to z. */
final class Name
{
    /** Second parts under which countries sell names, as in example.com.eg and example.co.uk. */
    private const SECOND = ['ac', 'co', 'com', 'edu', 'gob', 'gov', 'gouv', 'info', 'ltd', 'med', 'name', 'net', 'nom', 'or', 'org', 'plc', 'pro', 'sch', 'store', 'web'];

    /** "https://Shop.Example.com/x" gives "shop.example.com"; null when there is no usable name in it. */
    public static function clean(string $text): ?string
    {
        $text = trim(preg_replace('~^[a-z][a-z0-9+.-]*://~i', '', trim($text)) ?? '');
        $text = preg_split('~[/?#:\s]~u', $text)[0] ?? '';
        $text = rtrim(str_replace(['。', '．'], '.', $text), '.');
        if ($text === '' || strlen($text) > 253 * 4) {
            return null;
        }
        $ascii = idn_to_ascii(mb_strtolower($text, 'UTF-8'), IDNA_NONTRANSITIONAL_TO_ASCII | IDNA_CHECK_BIDI, INTL_IDNA_VARIANT_UTS46);
        if ($ascii === false || strlen($ascii) > 253) {
            return null;
        }
        $label = '(?!-)[a-z0-9-]{1,63}(?<!-)';

        return preg_match("/^(?:$label\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/", $ascii) ? $ascii : null;
    }

    /** The name without "www.", which is how one domain is written on the list whichever way somebody typed it. */
    public static function bare(string $name): string
    {
        return str_starts_with($name, 'www.') && substr_count($name, '.') > 1 ? substr($name, 4) : $name;
    }

    /** The name with its own letters, for people to read. */
    public static function show(string $name): string
    {
        return idn_to_utf8($name, IDNA_NONTRANSITIONAL_TO_UNICODE, INTL_IDNA_VARIANT_UTS46) ?: $name;
    }

    /** The part somebody registered, by its shape. The registry's own answer, when there is one, comes before this. */
    public static function registered(string $name): string
    {
        $labels = explode('.', $name);
        $n = count($labels);
        $take = $n > 2 && strlen($labels[$n - 1]) === 2 && in_array($labels[$n - 2], self::SECOND, true) ? 3 : 2;

        return implode('.', array_slice($labels, -$take));
    }
}
