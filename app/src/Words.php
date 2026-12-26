<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** The sentences of one language, with the values put in. */
final class Words
{
    public const LANGUAGES = ['en', 'ar', 'fr'];

    public readonly array $all;

    private function __construct(public readonly string $language)
    {
        $this->all = require __DIR__.'/../words/'.$language.'.php';
    }

    /** "ar-EG" gives Arabic; a language we do not speak gives English. */
    public static function for(string $locale): self
    {
        $language = strtolower(substr($locale, 0, 2));

        return new self(in_array($language, self::LANGUAGES, true) ? $language : 'en');
    }

    public function rtl(): bool
    {
        return $this->language === 'ar';
    }

    public function say(string $group, string $key, array $v = []): string
    {
        return $this->fill($this->all[$group][$key], $v);
    }

    /** @return array{0: string, 1: string} the title and the text of a finding */
    public function finding(array $finding): array
    {
        return array_map(fn (string $text): string => $this->fill($text, $finding['v']), $this->all['found'][$finding['code']]);
    }

    /** "1 day", "14 days", "يومان": every language counts in its own way. */
    public function days(int $n): string
    {
        return \MessageFormatter::formatMessage($this->language === 'ar' ? 'ar@numbers=latn' : $this->language, $this->all['days'], [$n]);
    }

    private function fill(string $text, array $v): string
    {
        $values = isset($v['days']) ? ['{left}' => $this->days((int) $v['days'])] : [];
        foreach ($v as $key => $value) {
            $value = match (true) {
                $key === 'date' => $this->date((string) $value),
                $key === 'name', $key === 'to' && Name::clean((string) $value) === $value => Name::show((string) $value),
                default => (string) $value,
            };
            // Names and addresses run from left to right, also inside an Arabic sentence.
            $values['{'.$key.'}'] = $this->rtl() && $key !== 'date' && preg_match('/[a-z]|\d\.\d/i', $value) ? "\u{2066}".$value."\u{2069}" : $value;
        }

        // French says "d’example.com" but "de shop.com".
        if ($this->language === 'fr' && preg_match('/^[aeiou]/i', $values['{name}'] ?? '')) {
            $text = str_replace('de {name}', 'd’{name}', $text);
        }

        return strtr($text, $values);
    }

    public function date(string $date): string
    {
        $pattern = ['en' => 'd MMMM y', 'fr' => 'd MMMM y', 'ar' => 'd MMMM y'][$this->language];
        $locale = $this->language === 'ar' ? 'ar_EG@numbers=latn' : $this->language;

        $said = (new \IntlDateFormatter($locale, \IntlDateFormatter::NONE, \IntlDateFormatter::NONE, 'UTC', null, $pattern))->format(strtotime($date.' 00:00:00 UTC'));

        return $this->language === 'fr' ? preg_replace('/^1 /', '1er ', $said) : $said;
    }
}
