<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

use Doctrine\DBAL\Connection;

/**
 * The watched addresses and the dates last read for them.
 *
 * @phpstan-type Row array{id: int, address: string, domain: string, domain_expires: int, domain_note: string, domain_warned: string, certificate_expires: int, certificate_note: string, certificate_warned: string, checked: int}
 */
class Store
{
    private const TABLE = 'tl_domain_expiry';

    private const NUMBERS = ['id', 'domain_expires', 'certificate_expires', 'checked'];

    public function __construct(private readonly Connection $connection)
    {
    }

    /**
     * Adds the domains of the website roots that are not in the list yet. One that you switched off stays off.
     */
    public function addWebsites(): void
    {
        $known = $this->connection->fetchFirstColumn('SELECT address FROM '.self::TABLE);

        foreach ($this->connection->fetchFirstColumn("SELECT DISTINCT dns FROM tl_page WHERE type = 'root' AND dns != ''") as $dns) {
            $address = Address::clean((string) $dns);

            if (null !== $address && !\in_array($address, $known, true)) {
                $this->connection->insert(self::TABLE, ['tstamp' => time(), 'address' => $address, 'watched' => 1]);
                $known[] = $address;
            }
        }
    }

    /**
     * @return list<Row> the watched addresses
     */
    public function all(): array
    {
        $rows = $this->connection->fetchAllAssociative('SELECT * FROM '.self::TABLE." WHERE watched = 1 AND address != '' ORDER BY checked, id");

        return array_map(static function (array $row): array {
            foreach (self::NUMBERS as $number) {
                $row[$number] = (int) $row[$number];
            }

            return $row;
        }, $rows);
    }

    /**
     * @param array<string, int|string> $values
     */
    public function save(int $id, array $values): void
    {
        $this->connection->update(self::TABLE, $values, ['id' => $id]);
    }
}
