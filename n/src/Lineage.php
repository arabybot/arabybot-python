<?php

declare(strict_types=1);

namespace ArabyHost\Webtrees\Nasab;

/**
 * Writes a lineage name (nasab) from the names of a person and the fathers above: محمود بن حسن بن علي السلحدار
 *
 * No webtrees in here, so it can be tested on its own.
 */
final class Lineage
{
    /** How "son of" and "daughter of" are written in Latin letters. */
    public const array SPELLINGS = [
        'bin'  => ['bin', 'bint'],
        'ibn'  => ['ibn', 'bint'],
        'ben'  => ['ben', 'bent'],
        'ould' => ['ould', 'mint'],
    ];

    /** Words between two names, as they may already stand in the tree. */
    private const array BETWEEN = ['بن', 'ابن', 'بنت', 'ولد', 'bin', 'bint', 'ibn', 'ben', 'bent', 'ould', 'mint'];

    /**
     * The person's own name out of the "given names" field.
     *
     * In Arabic trees that field often holds the father's and the grandfather's name too: "حسن محمود علي" for Hassan, son
     * of Mahmoud, son of Ali. What repeats the father's names at the end is left out, so that no father is named twice.
     *
     * @param string      $given  given names of the person
     * @param string|null $father given names of the father, null when he is not in the tree
     */
    public static function ownName(string $given, string|null $father): string
    {
        $words = self::words($given);

        if ($father === null || $words === []) {
            return implode(' ', $words);
        }

        $above = self::namesOnly(self::words($father));

        for ($start = 1, $count = count($words); $start < $count; $start++) {
            $rest = self::namesOnly(array_slice($words, $start));

            // "حسن محمود" under "محمود علي", "حسن محمود علي" under "محمود", "حسن بن محمود" under "محمود"
            $length = min(count($rest), count($above));

            if ($length > 0 && array_slice($rest, 0, $length) === array_slice($above, 0, $length)) {
                return implode(' ', array_slice($words, 0, $start));
            }
        }

        return implode(' ', $words);
    }

    /**
     * The words that join the names.
     *
     * @param list<array{name:string,sex:string}> $people   the person first, then father, grandfather …
     * @param string                              $spelling a key of SPELLINGS, for names in Latin letters
     *
     * @return list<string> one for every name after the first
     */
    public static function joins(array $people, string $spelling): array
    {
        $joins = [];

        for ($place = 1, $count = count($people); $place < $count; $place++) {
            // Only the first person can be a woman: everybody above is a father.
            $daughter = $place === 1 && $people[0]['sex'] === 'F';

            if (self::isArabic($people[$place - 1]['name'])) {
                $joins[] = $daughter ? 'بنت' : 'بن';
            } else {
                $joins[] = (self::SPELLINGS[$spelling] ?? self::SPELLINGS['bin'])[$daughter ? 1 : 0];
            }
        }

        return $joins;
    }

    /**
     * The whole name in one line.
     *
     * @param list<array{name:string,sex:string}> $people
     */
    public static function write(array $people, string $surname, string $spelling): string
    {
        if ($people === []) {
            return '';
        }

        $line = $people[0]['name'];

        foreach (self::joins($people, $spelling) as $place => $join) {
            $line .= ' ' . $join . ' ' . $people[$place + 1]['name'];
        }

        return trim($line . ' ' . $surname);
    }

    public static function isArabic(string $text): bool
    {
        return preg_match('/\p{Arabic}/u', $text) === 1;
    }

    /** @return list<string> */
    private static function words(string $text): array
    {
        return preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    }

    /**
     * The words in one spelling, without the ones that mean "son of".
     *
     * @param list<string> $words
     *
     * @return list<string>
     */
    private static function namesOnly(array $words): array
    {
        return array_values(array_diff(array_map(self::plain(...), $words), self::BETWEEN));
    }

    /** One spelling for comparing: vowel signs and the lengthening stroke go, and أ إ آ, ى, ة are read as ا, ي, ه. */
    private static function plain(string $word): string
    {
        $word = (string) preg_replace('/[\x{0610}-\x{061A}\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $word);

        return mb_strtolower(strtr($word, ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا', 'ى' => 'ي', 'ة' => 'ه', 'ؤ' => 'و', 'ئ' => 'ي']), 'UTF-8');
    }
}
