<?php

declare(strict_types=1);

namespace ArabyBot\Webtrees\WhatsApp;

/**
 * Reads a phone number the way people write it in a family tree, and gives the digits WhatsApp needs.
 *
 * The rules of each country are in resources/data/regions.json, from Google's libphonenumber (Apache License 2.0).
 */
final class PhoneBook
{
    /** Marks nobody sees, which come along when a number is copied from a page or a chat. */
    private const string INVISIBLE = '/[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}\x{2066}-\x{2069}\x{FEFF}]/u';

    private const string ALLOWED = '/^[\d\s()+.\/\x{2010}-\x{2015}\x{2212}-]*$/u';

    /** @var array<string,array<string,mixed>> */
    private array $regions;

    /** @var array<string,list<string>> calling code => regions, the main one first */
    private array $by_code = [];

    public function __construct(string $file)
    {
        $this->regions = json_decode((string) file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);

        foreach ($this->regions as $id => $region) {
            $code  = $region['code'];
            $other = $this->by_code[$code] ?? [];

            $this->by_code[$code] = ($region['main'] ?? false) ? [$id, ...$other] : [...$other, $id];
        }
    }

    /**
     * Countries for a list of choices, in Arabic, French or English.
     *
     * @return array<string,string> e.g. ['EG' => 'Egypt +20']
     */
    public function countries(string $language): array
    {
        $column = match (substr($language, 0, 2)) {
            'ar'    => 1,
            'fr'    => 2,
            default => 0,
        };

        $names = array_map(static fn (array $region): string => $region['names'][$column] . ' +' . $region['code'], $this->regions);

        if (class_exists(\Collator::class)) {
            (new \Collator($language))->asort($names);
        } else {
            asort($names);
        }

        return $names;
    }

    /**
     * The number for a wa.me address: country code first, digits only.
     *
     * @param string $value   as written in the tree
     * @param string $country two letters, for numbers written without a country code; empty when not known
     *
     * @return string|null null when it is no number that can have WhatsApp, or when its country is not known
     */
    public function whatsapp(string $value, string $country = ''): string|null
    {
        $text = trim((string) preg_replace(self::INVISIBLE, '', self::asciiDigits($value)));

        if (preg_match(self::ALLOWED, $text) !== 1) {
            return null;
        }

        $digits = (string) preg_replace('/\D/', '', $text);

        if (strlen($digits) < 4 || strlen($digits) > 18) {
            return null;
        }

        if (str_starts_with(ltrim($text, '( '), '+')) {
            return $this->abroad($digits);
        }

        $rules = $this->regions[$country] ?? null;

        if ($rules === null) {
            return str_starts_with($digits, '00') ? $this->abroad(substr($digits, 2)) : null;
        }

        $home = $this->atHome($rules, $digits);

        if ($home !== null) {
            return $home;
        }

        if (preg_match('/^(?:' . ($rules['out'] ?? '00') . ')/', $digits, $match) === 1) {
            return $this->abroad(substr($digits, strlen($match[0])));
        }

        return null;
    }

    /** Arabic, Persian, Indian and other digits as 0-9. */
    public static function asciiDigits(string $text): string
    {
        return (string) preg_replace_callback(
            '/\p{Nd}/u',
            static function (array $match): string {
                // In Unicode the ten digits of a script always stand together, in order.
                if (class_exists(\IntlChar::class)) {
                    return (string) \IntlChar::charDigitValue($match[0]);
                }

                $code = mb_ord($match[0], 'UTF-8');

                foreach ([0x0030, 0x0660, 0x06F0, 0x07C0, 0x0966, 0x09E6, 0x0A66, 0x0AE6, 0xFF10] as $zero) {
                    if ($code >= $zero && $code <= $zero + 9) {
                        return (string) ($code - $zero);
                    }
                }

                return $match[0];
            },
            $text
        );
    }

    /** The number after + or 00. */
    private function abroad(string $digits): string|null
    {
        foreach ([1, 2, 3] as $size) {
            $code = substr($digits, 0, $size);

            if (!isset($this->by_code[$code])) {
                continue;
            }

            foreach ($this->by_code[$code] as $id) {
                $national = $this->withoutTrunk($this->regions[$id], substr($digits, $size));

                if ($this->fits($this->regions[$id]['mobile'], $national)) {
                    return $code . $national;
                }
            }

            return null;
        }

        return null;
    }

    /**
     * The number as it is written inside its own country.
     *
     * @param array<string,mixed> $rules
     */
    private function atHome(array $rules, string $digits): string|null
    {
        $tries = [$this->withoutTrunk($rules, $digits)];

        if (str_starts_with($digits, $rules['code'])) {
            $tries[] = $this->withoutTrunk($rules, substr($digits, strlen($rules['code'])));
        }

        foreach ($tries as $national) {
            if ($this->fits($rules['mobile'], $national)) {
                return $rules['code'] . $national;
            }
        }

        return null;
    }

    /**
     * 0100 123 4567 -> 100 123 4567: what is dialled only inside the country goes.
     *
     * @param array<string,mixed> $rules
     */
    private function withoutTrunk(array $rules, string $digits): string
    {
        if (($rules['trunk'] ?? '') === '' || preg_match('/^(?:' . $rules['trunk'] . ')/', $digits, $found) !== 1 || $found[0] === '') {
            return $digits;
        }

        $rest   = substr($digits, strlen($found[0]));
        $groups = array_slice($found, 1);

        if (($rules['rule'] ?? '') !== '' && $groups !== [] && end($groups) !== '') {
            $short = preg_replace_callback('/\$(\d)/', static fn (array $group): string => $found[(int) $group[1]] ?? '', $rules['rule']) . $rest;
        } else {
            $short = $rest;
        }

        return $this->fits($rules['any'], $digits) && !$this->fits($rules['any'], $short) ? $digits : $short;
    }

    private function fits(string $pattern, string $digits): bool
    {
        return $pattern !== '' && preg_match('/^(?:' . $pattern . ')$/D', $digits) === 1;
    }
}
