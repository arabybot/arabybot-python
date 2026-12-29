<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

use ArabyHost\ContaoDomainExpiry\Reading\Certificate;
use ArabyHost\ContaoDomainExpiry\Reading\Registry;

/**
 * Reads the dates that are due, and writes an email when one is close.
 *
 * @phpstan-import-type Row from Store
 *
 * @phpstan-type Item array{name: string, what: 'domain'|'certificate', expires: int, stage: int|null, told: string, ids: list<int>}
 */
class Watch
{
    private const DAY = 86400;

    /** A date this many days away, or closer, is read every day; a later one every week. */
    private const SOON = 60;

    /**
     * @param list<int> $days
     * @param list<int> $certificateDays
     */
    public function __construct(
        private readonly Store $store,
        private readonly Registry $registry,
        private readonly Certificate $certificate,
        private readonly Mail $mail,
        private readonly array $days,
        private readonly array $certificateDays,
    ) {
    }

    /**
     * @param int  $seconds how long it may take; the rest is read the next time
     * @param bool $new     only the addresses that were never read
     * @param bool $all     also what is not due yet
     */
    public function read(int $seconds, bool $new = false, bool $all = false): void
    {
        $end = microtime(true) + $seconds;
        $now = time();
        $this->store->addWebsites();
        $done = [];

        // Those never read come first, then those read the longest ago.
        foreach ($this->store->all() as $row) {
            if (!$all && ($new ? 0 !== $row['checked'] : !self::isDue($row, $now))) {
                continue;
            }

            if (microtime(true) > $end) {
                break;
            }

            $name = Address::name($row['address']);
            $values = ['checked' => $now];

            // Several addresses of one domain ask its registry once.
            $answer = self::under($name, $done) ?? $this->registry->read($name);

            // A registry that is down for a day does not erase the date it gave before.
            if ('unreachable' !== $answer['note'] || '' === $row['domain']) {
                $values += [
                    'domain' => (string) $answer['domain'],
                    'domain_expires' => (int) $answer['expires'],
                    'domain_note' => $answer['note'],
                ];
            }

            if (null !== $answer['domain']) {
                $done[$answer['domain']] = $answer;
            }

            // Nor does a website that is down for a moment erase the date of its certificate.
            $certificate = $this->certificate->read($row['address']);

            if (null !== $certificate['expires'] || 0 === $row['certificate_expires']) {
                $values += [
                    'certificate_expires' => (int) $certificate['expires'],
                    'certificate_note' => $certificate['note'],
                ];
            }

            $this->store->save($row['id'], $values);
        }
    }

    /**
     * @return list<Row>
     */
    public function rows(): array
    {
        return $this->store->all();
    }

    /**
     * @return list<Item> every date known, a domain once, the closest first
     */
    public function dates(): array
    {
        $items = [];

        foreach ($this->store->all() as $row) {
            foreach (['domain' => $row['domain'], 'certificate' => $row['address']] as $what => $name) {
                $expires = $row[$what.'_expires'];

                if (0 === $expires) {
                    continue;
                }

                $items[$what.' '.$name] ??= [
                    'name' => $name,
                    'what' => $what,
                    'expires' => $expires,
                    'stage' => $this->stage($what, $expires),
                    'told' => $row[$what.'_warned'],
                    'ids' => [],
                ];

                $items[$what.' '.$name]['ids'][] = $row['id'];
            }
        }

        usort($items, static fn (array $a, array $b): int => $a['expires'] <=> $b['expires']);

        return $items;
    }

    /**
     * @return list<Item> the dates that are close enough to act on
     */
    public function close(): array
    {
        return array_values(array_filter($this->dates(), static fn (array $item): bool => null !== $item['stage']));
    }

    /**
     * Sends one email about every date that reached one of the chosen days, each day once.
     *
     * @return list<string> what the email was about; empty when there was nothing to say, or it could not be sent
     */
    public function warn(): array
    {
        $items = array_values(array_filter($this->close(), static function (array $item): bool {
            [$expires, $stage] = explode(':', $item['told']) + ['', ''];

            // Less than a day apart is the same date: some registries move it by some hours.
            return abs((int) $expires - $item['expires']) >= self::DAY || $item['stage'] < (int) $stage;
        }));

        if ([] === $items || !$this->mail->send($items)) {
            return [];
        }

        foreach ($items as $item) {
            foreach ($item['ids'] as $id) {
                $this->store->save($id, [$item['what'].'_warned' => $item['expires'].':'.$item['stage']]);
            }
        }

        return array_column($items, 'name');
    }

    /**
     * Whole days left, negative once it is over.
     */
    public static function left(int $expires): int
    {
        return (int) floor(($expires - time()) / self::DAY);
    }

    /**
     * @return int|null the smallest of the chosen days that was reached, -1 once it is over, null when it is far away
     */
    private function stage(string $what, int $expires): int|null
    {
        $left = self::left($expires);

        if ($left < 0) {
            return -1;
        }

        $reached = array_filter('domain' === $what ? $this->days : $this->certificateDays, static fn (int $day): bool => $left <= $day);

        return [] === $reached ? null : min($reached);
    }

    /**
     * @param Row $row
     */
    private static function isDue(array $row, int $now): bool
    {
        $soon = $now + self::SOON * self::DAY;
        $close = $row['certificate_expires'] < $soon || ($row['domain_expires'] > 0 && $row['domain_expires'] < $soon) || 'unreachable' === $row['domain_note'];

        // 22 hours, so that a daily run that starts a little earlier than yesterday's still reads.
        return $row['checked'] <= $now - ($close ? 22 * 3600 : 7 * self::DAY);
    }

    /**
     * @param array<string, array{domain: string, expires: int|null, note: string}> $done
     *
     * @return array{domain: string, expires: int|null, note: string}|null the answer for the domain that a name belongs to
     */
    private static function under(string $name, array $done): array|null
    {
        foreach ($done as $domain => $answer) {
            if (str_ends_with('.'.$name, '.'.$domain)) {
                return $answer;
            }
        }

        return null;
    }
}
