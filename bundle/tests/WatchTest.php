<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Tests;

use ArabyHost\ContaoDomainExpiry\Mail;
use ArabyHost\ContaoDomainExpiry\Reading\Certificate;
use ArabyHost\ContaoDomainExpiry\Reading\Registry;
use ArabyHost\ContaoDomainExpiry\Store;
use ArabyHost\ContaoDomainExpiry\Watch;
use PHPUnit\Framework\TestCase;

final class WatchTest extends TestCase
{
    /** @var array<int, array<string, int|string>> */
    private array $rows = [];

    /** @var array<string, array{domain: string|null, expires: int|null, note: string}> */
    private array $domains = [];

    /** @var array<string, int> */
    private array $certificates = [];

    /** @var list<string> */
    private array $asked = [];

    /** @var list<list<string>> */
    private array $mails = [];

    private bool $mailWorks = true;

    public function testReadsWhatIsDue(): void
    {
        $this->row(1, 'example.org');
        $this->row(2, 'shop.example.org');
        $this->row(3, 'far.com', ['checked' => time() - 3 * 86400, 'domain' => 'far.com', 'domain_expires' => self::in(300), 'certificate_expires' => self::in(80)]);
        $this->row(4, 'close.com', ['checked' => time() - 86400, 'domain' => 'close.com', 'domain_expires' => self::in(20), 'certificate_expires' => self::in(80)]);
        $this->row(5, 'nobody.com');
        $this->domains = ['example.org' => ['domain' => 'example.org', 'expires' => self::in(200), 'note' => ''], 'close.com' => ['domain' => null, 'expires' => null, 'note' => 'unreachable']];
        $this->certificates = ['example.org' => self::in(60), 'shop.example.org' => self::in(5)];

        $watch = $this->watch();
        $watch->read(60);

        // One domain is asked for once, and one that was read lately and is far away is not asked for at all.
        $this->assertSame(['example.org', 'close.com', 'nobody.com'], $this->asked);
        $this->assertSame('example.org', $this->rows[2]['domain']);
        $this->assertSame($this->rows[1]['domain_expires'], $this->rows[2]['domain_expires']);
        $this->assertSame($this->certificates['shop.example.org'], $this->rows[2]['certificate_expires']);

        // Neither a silent registry nor a website that is down erases a date.
        $this->assertSame('close.com', $this->rows[4]['domain']);
        $this->assertGreaterThan(time(), $this->rows[4]['domain_expires']);
        $this->assertGreaterThan(time(), $this->rows[4]['certificate_expires']);

        // Where there never was one, the reason is kept.
        $this->assertSame(['unknown', 'none'], [$this->rows[5]['domain_note'], $this->rows[5]['certificate_note']]);
    }

    public function testReadsOnlyNewOnesForTheList(): void
    {
        $this->row(1, 'old.org', ['checked' => 1]);
        $this->row(2, 'new.org');
        $this->watch()->read(60, new: true);

        $this->assertSame(['new.org'], $this->asked);
    }

    public function testWarnsOnceForEachDay(): void
    {
        $this->row(1, 'example.org', ['checked' => time(), 'domain' => 'example.org', 'domain_expires' => self::in(29), 'certificate_expires' => self::in(29)]);
        $this->row(2, 'shop.example.org', ['checked' => time(), 'domain' => 'example.org', 'domain_expires' => self::in(29), 'certificate_expires' => self::in(6)]);
        $watch = $this->watch();

        // The domain once although two addresses use it, and the certificate that has 29 days not at all.
        $this->assertSame(['shop.example.org', 'example.org'], $watch->warn());
        $this->assertSame([], $watch->warn());

        // The registry moves the date by an hour.
        $this->rows[1]['domain_expires'] += 3600;
        $this->rows[2]['domain_expires'] += 3600;
        $this->assertSame([], $watch->warn());

        // The next of the chosen days.
        $this->rows[1]['domain_expires'] = $this->rows[2]['domain_expires'] = self::in(13);
        $this->assertSame(['example.org'], $watch->warn());
        $this->assertSame([], $watch->warn());

        // Over.
        $this->rows[1]['domain_expires'] = $this->rows[2]['domain_expires'] = self::in(-2);
        $this->assertSame(['example.org'], $watch->warn());
        $this->assertSame([], $watch->warn());

        // Renewed, and close again a year later.
        $this->rows[1]['domain_expires'] = $this->rows[2]['domain_expires'] = self::in(360);
        $this->assertSame([], $watch->warn());
        $this->rows[1]['domain_expires'] = $this->rows[2]['domain_expires'] = self::in(30);
        $this->assertSame(['example.org'], $watch->warn());
        $this->assertCount(4, $this->mails);
    }

    public function testAnEmailThatFailedIsSentTheNextDay(): void
    {
        $this->row(1, 'example.org', ['checked' => time(), 'domain' => 'example.org', 'domain_expires' => self::in(3), 'certificate_expires' => 0]);
        $watch = $this->watch();

        $this->mailWorks = false;
        $this->assertSame([], $watch->warn());
        $this->mailWorks = true;
        $this->assertSame(['example.org'], $watch->warn());
    }

    private static function in(int $days): int
    {
        return time() + $days * 86400 + 3600;
    }

    /**
     * @param array<string, int|string> $values
     */
    private function row(int $id, string $address, array $values = []): void
    {
        $this->rows[$id] = $values + ['id' => $id, 'address' => $address, 'domain' => '', 'domain_expires' => 0, 'domain_note' => '', 'domain_warned' => '', 'certificate_expires' => 0, 'certificate_note' => '', 'certificate_warned' => '', 'checked' => 0];
    }

    private function watch(): Watch
    {
        $store = $this->createStub(Store::class);
        $store->method('all')->willReturnCallback(fn (): array => array_values($this->rows));
        $store->method('save')->willReturnCallback(function (int $id, array $values): void {
            $this->rows[$id] = $values + $this->rows[$id];
        });

        $registry = $this->createStub(Registry::class);
        $registry->method('read')->willReturnCallback(function (string $name): array {
            $this->asked[] = $name;

            return $this->domains[$name] ?? ['domain' => null, 'expires' => null, 'note' => 'unknown'];
        });

        $certificate = $this->createStub(Certificate::class);
        $certificate->method('read')->willReturnCallback(fn (string $address): array => isset($this->certificates[$address])
            ? ['expires' => $this->certificates[$address], 'note' => '']
            : ['expires' => null, 'note' => 'none']);

        $mail = $this->createStub(Mail::class);
        $mail->method('send')->willReturnCallback(function (array $items): bool {
            $this->mails[] = array_column($items, 'name');

            return $this->mailWorks;
        });

        return new Watch($store, $registry, $certificate, $mail, [30, 14, 7, 3, 1], [7, 3, 1]);
    }
}
