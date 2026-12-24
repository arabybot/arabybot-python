<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

namespace ArabyBot\Plugin\System\ArabybotChat\Support;

\defined('_JEXEC') or die;

/**
 * A contact form is open to anyone, and every message costs money: a ceiling for each hour.
 */
final class Limit
{
    public function __construct(private string $file, private int $perHour)
    {
    }

    /** @return string why this message may not go, or nothing; it counts when it may */
    public function refuse(): string
    {
        $folder = \dirname($this->file);

        if ((!is_dir($folder) && !@mkdir($folder, 0755, true)) || !($file = @fopen($this->file, 'c+')) || !flock($file, LOCK_EX)) {
            return 'administrator/cache cannot be written, so messages cannot be counted.';
        }

        $since = time() - 3600;
        $sent  = array_filter((array) json_decode((string) stream_get_contents($file), true), static fn ($at) => \is_int($at) && $at > $since);
        $full  = \count($sent) >= $this->perHour;

        if (!$full) {
            $sent[] = time();
        }

        ftruncate($file, 0);
        rewind($file);
        fwrite($file, json_encode(array_values($sent)));
        flock($file, LOCK_UN);
        fclose($file);

        return $full ? 'The limit of ' . $this->perHour . ' messages an hour is reached.' : '';
    }
}
