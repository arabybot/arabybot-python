<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp;

use InvalidArgumentException;
use Stringable;

/**
 * A phone number of an Arab country, read from what a person typed.
 *
 * It fits the country's numbering plan. That is no proof that the line is in service or that it has WhatsApp.
 */
final readonly class PhoneNumber implements Stringable
{
    private function __construct(
        /** The international form (E.164): +201001234567. */
        public string $e164,
        /** The country's two letters: EG. */
        public string $country,
        public bool $isMobile,
    ) {
    }

    /**
     * Reads `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧`, `+20 100 123 4567` or `0020 100 1234567`.
     *
     * @param string|null $country the two letters of the country for numbers typed without a calling code, such as EG
     *
     * @return self|null null when it is not a number of an Arab country, or when the country is missing and not given
     */
    public static function read(string $typed, ?string $country = null): ?self
    {
        $home = $country === null || $country === '' ? null : self::plan($country);
        [$digits, $international] = self::split($typed);
        if ($digits === '') {
            return null;
        }
        if (! $international && $home !== null && ($found = self::fit(strtoupper((string) $country), $home, $digits)) !== null) {
            return $found;
        }
        foreach (self::plans() as $code => $plan) {
            if (str_starts_with($digits, $plan['code'])) {
                return self::fit($code, $plan, substr($digits, strlen($plan['code'])));
            }
        }

        return null;
    }

    /**
     * The two letters of the countries this class knows.
     *
     * @return list<string>
     */
    public static function countries(): array
    {
        return array_keys(self::plans());
    }

    /** A mobile number of the country as people write it at home, for a placeholder or an error message. */
    public static function example(string $country): string
    {
        $plan = self::plan($country);

        return ($plan['zero'] ? '0' : '') . $plan['example'];
    }

    /** The country's name, in Arabic or in English. */
    public static function nameOf(string $country, string $locale = 'en'): string
    {
        return self::plan($country)[str_starts_with($locale, 'ar') ? 'ar' : 'en'];
    }

    /** The digits without the plus, as WhatsApp's own links and most APIs want them. */
    public function digits(): string
    {
        return substr($this->e164, 1);
    }

    public function __toString(): string
    {
        return $this->e164;
    }

    /**
     * @return array{string, bool} the digits, empty when the text holds something else, and whether they begin with a
     * calling code
     */
    private static function split(string $typed): array
    {
        $text = (string) preg_replace('/[\x{00AD}\x{061C}\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}\x{2066}-\x{2069}\x{FEFF}]/u', '', mb_scrub($typed));
        foreach (['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹'] as $numerals) {
            $text = str_replace(mb_str_split($numerals), str_split('0123456789'), $text);
        }
        // Spaces of every kind, dashes of every kind, dots, brackets and slashes only make a number easier to read.
        if (preg_match('/^[\s(]*(\+|00)?([\d\s().\/\p{Pd}\x{00A0}\x{202F}]*)$/u', $text, $parts) !== 1) {
            return ['', false];
        }
        $digits = (string) preg_replace('/\D+/', '', $parts[2]);

        return [strlen($digits) <= 15 ? $digits : '', $parts[1] !== ''];
    }

    /**
     * @param array{code: string, zero: bool, mobile: string, other: string} $plan
     */
    private static function fit(string $country, array $plan, string $digits): ?self
    {
        // "+20 0100 123 4567": many people keep the zero of home behind the calling code.
        foreach ($plan['zero'] && str_starts_with($digits, '0') ? [substr($digits, 1), $digits] : [$digits] as $number) {
            foreach (['mobile' => true, 'other' => false] as $kind => $isMobile) {
                if (preg_match('/^(?:' . $plan[$kind] . ')$/D', $number) === 1) {
                    return new self('+' . $plan['code'] . $number, $country, $isMobile);
                }
            }
        }

        return null;
    }

    /**
     * @return array{code: string, zero: bool, mobile: string, other: string, example: string, en: string, ar: string}
     */
    private static function plan(string $country): array
    {
        return self::plans()[strtoupper($country)]
            ?? throw new InvalidArgumentException("\"$country\" is not one of: " . implode(', ', self::countries()) . '.');
    }

    /**
     * @return array<string, array{code: string, zero: bool, mobile: string, other: string, example: string, en: string, ar: string}>
     */
    private static function plans(): array
    {
        /** @var array<string, array{code: string, zero: bool, mobile: string, other: string, example: string, en: string, ar: string}>|null $plans */
        static $plans = null;

        return $plans ??= require __DIR__ . '/../resources/phone-plans.php';
    }
}
