<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

use PDO;

/** What the app keeps: the shop's address, where to send alerts, and the domains with their last result. Nothing about customers or orders. */
final class Store
{
    public const MOST_DOMAINS = 20;

    private PDO $db;

    public function __construct(string $file)
    {
        $this->db = new PDO('sqlite:'.$file, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 8]);
        $this->db->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON');
        $this->db->exec(<<<'SQL'
            CREATE TABLE IF NOT EXISTS shops (
                shop TEXT PRIMARY KEY, email TEXT NOT NULL DEFAULT '', confirmed INTEGER NOT NULL DEFAULT 0, alerts INTEGER NOT NULL DEFAULT 0,
                locale TEXT NOT NULL DEFAULT 'en', language TEXT NOT NULL DEFAULT '', name TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS domains (
                shop TEXT NOT NULL REFERENCES shops (shop) ON DELETE CASCADE, name TEXT NOT NULL, in_store INTEGER NOT NULL DEFAULT 0,
                own_date TEXT, result TEXT, checked INTEGER NOT NULL DEFAULT 0, told TEXT, created INTEGER NOT NULL, PRIMARY KEY (shop, name)
            );
            CREATE TABLE IF NOT EXISTS counts (who TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, day));
            CREATE TABLE IF NOT EXISTS memory (name TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL);
            SQL);
    }

    public function shop(string $shop): ?array
    {
        return $this->row('SELECT * FROM shops WHERE shop = ?', [$shop]);
    }

    public function open(string $shop, string $locale, string $name): array
    {
        $this->run('INSERT INTO shops (shop, locale, name, created) VALUES (?, ?, ?, ?) ON CONFLICT (shop) DO UPDATE SET locale = excluded.locale, name = COALESCE(NULLIF(excluded.name, \'\'), name)', [$shop, $locale, mb_substr($name, 0, 120, 'UTF-8'), time()]);

        return $this->shop($shop);
    }

    public function alerts(string $shop, string $email, bool $confirmed, bool $on): void
    {
        $this->run('UPDATE shops SET email = ?, confirmed = ?, alerts = ? WHERE shop = ?', [$email, (int) $confirmed, (int) $on, $shop]);
    }

    public function language(string $shop, string $language): void
    {
        $this->run('UPDATE shops SET language = ? WHERE shop = ?', [$language, $shop]);
    }

    /** Everything the app knows about a shop goes, at once. */
    public function forget(string $shop): void
    {
        $this->run('DELETE FROM shops WHERE shop = ?', [$shop]);
        $this->run('DELETE FROM counts WHERE who = ?', [$shop]);
    }

    /** @return list<array> */
    public function domains(string $shop): array
    {
        $rows = $this->rows('SELECT * FROM domains WHERE shop = ? ORDER BY in_store DESC, name', [$shop]);
        foreach ($rows as &$row) {
            $row['result'] = $row['result'] === null ? null : json_decode($row['result'], true);
            $row['told'] = $row['told'] === null ? null : json_decode($row['told'], true);
        }

        return $rows;
    }

    public function domain(string $shop, string $name): ?array
    {
        foreach ($this->domains($shop) as $row) {
            if ($row['name'] === $name) {
                return $row;
            }
        }

        return null;
    }

    /** The store's own names follow the store: new ones come in, and one that left it is only kept when somebody added it by hand. */
    public function follow(string $shop, array $names): void
    {
        $names = array_slice(array_values(array_unique($names)), 0, self::MOST_DOMAINS);
        $this->db->beginTransaction();
        $this->run('DELETE FROM domains WHERE shop = ? AND in_store = 1'.($names === [] ? '' : ' AND name NOT IN ('.implode(',', array_fill(0, count($names), '?')).')'), [$shop, ...$names]);
        foreach ($names as $name) {
            $this->run('INSERT INTO domains (shop, name, in_store, created) VALUES (?, ?, 1, ?) ON CONFLICT (shop, name) DO UPDATE SET in_store = 1', [$shop, $name, time()]);
            // The same domain, added by hand before the store used it: one line is enough, and a date written there is kept.
            $twin = [$shop, $name === Name::bare($name) ? 'www.'.$name : Name::bare($name)];
            $this->run('UPDATE domains SET own_date = COALESCE(own_date, (SELECT own_date FROM domains WHERE shop = ? AND name = ? AND in_store = 0)) WHERE shop = ? AND name = ?', [...$twin, $shop, $name]);
            $this->run('DELETE FROM domains WHERE shop = ? AND name = ? AND in_store = 0', $twin);
        }
        $this->db->commit();
    }

    public function add(string $shop, string $name): bool
    {
        if (count($this->domains($shop)) >= self::MOST_DOMAINS) {
            return false;
        }
        $this->run('INSERT OR IGNORE INTO domains (shop, name, created) VALUES (?, ?, ?)', [$shop, $name, time()]);

        return true;
    }

    public function drop(string $shop, string $name): void
    {
        $this->run('DELETE FROM domains WHERE shop = ? AND name = ? AND in_store = 0', [$shop, $name]);
    }

    public function ownDate(string $shop, string $name, ?string $date): void
    {
        $this->run('UPDATE domains SET own_date = ? WHERE shop = ? AND name = ?', [$date, $shop, $name]);
    }

    public function result(string $shop, string $name, array $result): void
    {
        $this->run('UPDATE domains SET result = ?, checked = ? WHERE shop = ? AND name = ?', [json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), time(), $shop, $name]);
    }

    public function told(string $shop, string $name, array $told): void
    {
        $this->run('UPDATE domains SET told = ? WHERE shop = ? AND name = ?', [json_encode($told), $shop, $name]);
    }

    /** @return list<array> the shops that asked for alerts */
    public function watched(): array
    {
        return $this->rows("SELECT * FROM shops WHERE alerts = 1 AND confirmed = 1 AND email <> '' ORDER BY shop", []);
    }

    /** Counts one more for today and says whether that is still within the limit. */
    public function within(string $who, int $most): bool
    {
        $day = gmdate('Y-m-d');
        $this->run('DELETE FROM counts WHERE day < ?', [gmdate('Y-m-d', time() - 2 * 86400)]);
        $this->run('INSERT INTO counts (who, day, n) VALUES (?, ?, 1) ON CONFLICT (who, day) DO UPDATE SET n = n + 1', [$who, $day]);

        return (int) $this->row('SELECT n FROM counts WHERE who = ? AND day = ?', [$who, $day])['n'] <= $most;
    }

    public function recall(string $name, int $seconds): ?array
    {
        $row = $this->row('SELECT value, at FROM memory WHERE name = ?', [$name]);

        return $row !== null && time() - $row['at'] < $seconds ? json_decode($row['value'], true) : null;
    }

    public function remember(string $name, array $value): void
    {
        $this->run('INSERT OR REPLACE INTO memory (name, value, at) VALUES (?, ?, ?)', [$name, json_encode($value), time()]);
    }

    private function run(string $sql, array $values): \PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($values);

        return $statement;
    }

    private function rows(string $sql, array $values): array
    {
        return $this->run($sql, $values)->fetchAll();
    }

    private function row(string $sql, array $values): ?array
    {
        return $this->run($sql, $values)->fetch() ?: null;
    }
}
