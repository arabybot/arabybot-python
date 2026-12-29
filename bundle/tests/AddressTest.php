<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Tests;

use ArabyHost\ContaoDomainExpiry\Address;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class AddressTest extends TestCase
{
    #[DataProvider('addresses')]
    public function testClean(string $written, string|null $kept): void
    {
        $this->assertSame($kept, Address::clean($written));
    }

    /**
     * @return iterable<array{string, string|null}>
     */
    public static function addresses(): iterable
    {
        yield ['example.org', 'example.org'];
        yield [' https://Shop.Example.org/en/page?x=1 ', 'shop.example.org'];
        yield ['https://example.org:8443', 'example.org:8443'];
        yield ['example.org:8443', 'example.org:8443'];
        yield ['http://example.org:8080', 'example.org'];
        yield ['example.org:443', 'example.org'];
        yield ['München.de', 'xn--mnchen-3ya.de'];
        yield ['موقع.مصر', 'xn--4gbrim.xn--wgbh1c'];
        yield ['example.org.', 'example.org'];
        yield ['localhost', null];
        yield ['site.local', null];
        yield ['192.168.1.1', null];
        yield ['[::1]:8443', null];
        yield ['two words.org', null];
        yield ['', null];
    }

    public function testReadable(): void
    {
        $this->assertSame('münchen.de', Address::readable('xn--mnchen-3ya.de'));
        $this->assertSame('münchen.de:8443', Address::readable('xn--mnchen-3ya.de:8443'));
        $this->assertSame('example.org', Address::readable('example.org'));
        $this->assertSame('example.org', Address::name('example.org:8443'));
    }
}
