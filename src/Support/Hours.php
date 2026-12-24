<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

namespace ArabyBot\Plugin\System\ArabybotChat\Support;

\defined('_JEXEC') or die;

/**
 * The days and the hours in which someone answers.
 */
final class Hours
{
    /** "09:00"; null when no hours were chosen */
    private ?string $opens;

    /** Before the opening it means the next morning; the same as the opening, the whole day */
    private ?string $closes;

    /** @param int[] $days 1 is Monday and 7 is Sunday */
    public function __construct(private array $days, string $opens, string $closes)
    {
        $this->days = array_map('intval', $days);
        $opens      = self::time($opens);
        $closes     = self::time($closes);

        $this->opens  = $opens !== null && $closes !== null ? $opens : null;
        $this->closes = $this->opens !== null ? $closes : null;
    }

    /** Browsers send "09:00" or "09:00:00". */
    private static function time(string $text): ?string
    {
        return preg_match('/^((?:[01]\d|2[0-3]):[0-5]\d)(?::\d\d)?$/', trim($text), $found) ? $found[1] : null;
    }

    /**
     * @param \DateTimeImmutable $now in the site's time zone
     *
     * @return array{open: bool, next: ?array{day: int, time: string}} next is the next opening: null while open, or when there is none
     */
    public function now(\DateTimeImmutable $now): array
    {
        if ($this->isOpen($now)) {
            return ['open' => true, 'next' => null];
        }

        $opens = $this->opens ?? '00:00';

        for ($ahead = 0; $ahead <= 7; $ahead++) {
            $day = (int) $now->modify("+$ahead days")->format('N');

            if (\in_array($day, $this->days, true) && ($ahead > 0 || $now->format('H:i') < $opens)) {
                return ['open' => false, 'next' => ['day' => $day, 'time' => $opens]];
            }
        }

        return ['open' => false, 'next' => null];
    }

    private function isOpen(\DateTimeImmutable $now): bool
    {
        $time  = $now->format('H:i');
        $today = \in_array((int) $now->format('N'), $this->days, true);

        if ($this->opens === null || $this->opens === $this->closes) {
            return $today;
        }

        if ($this->opens < $this->closes) {
            return $today && $time >= $this->opens && $time < $this->closes;
        }

        // 18:00 to 02:00: this evening, or what is left of last night's.
        $yesterday = \in_array((int) $now->modify('-1 day')->format('N'), $this->days, true);

        return ($today && $time >= $this->opens) || ($yesterday && $time < $this->closes);
    }
}
