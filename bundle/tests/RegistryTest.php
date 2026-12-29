<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Tests;

use ArabyHost\ContaoDomainExpiry\Reading\Registry;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

final class RegistryTest extends TestCase
{
    private const LIST = '{"services":[[["org","com"],["http://rdap.one/","https://rdap.one/"]],[["uk"],["https://rdap.uk"]]]}';

    /** @var list<string> */
    private array $asked = [];

    public function testReadsTheDomainAnAddressBelongsTo(): void
    {
        $registry = $this->registry([
            'https://rdap.one/domain/example.org' => '{"objectClassName":"domain","events":[{"eventAction":"registration","eventDate":"2020-01-10T00:00:00Z"},{"eventAction":"expiration","eventDate":"2027-01-10T00:00:00Z"}]}',
        ]);

        $this->assertSame(['domain' => 'example.org', 'expires' => 1799539200, 'note' => ''], $registry->read('shop.example.org'));
        $this->assertSame([Registry::LIST, 'https://rdap.one/domain/example.org'], $this->asked);
    }

    public function testGoesPastAnEndingThatHasTwoParts(): void
    {
        $registry = $this->registry([
            'https://rdap.uk/domain/co.uk' => '{"objectClassName":"domain","events":[]}',
            'https://rdap.uk/domain/example.co.uk' => '{"objectClassName":"domain","events":[{"eventAction":"expiration","eventDate":"2027-01-10T00:00:00Z"}]}',
        ]);

        $this->assertSame('example.co.uk', $registry->read('shop.example.co.uk')['domain']);
    }

    public function testSaysWhyThereIsNoDate(): void
    {
        $registry = $this->registry(['https://rdap.one/domain/private.org' => '{"objectClassName":"domain"}', 'https://rdap.one/domain/broken.org' => 503]);

        $this->assertSame(['domain' => null, 'expires' => null, 'note' => 'unpublished'], $registry->read('example.de'));
        $this->assertSame(['domain' => 'private.org', 'expires' => null, 'note' => 'unpublished'], $registry->read('private.org'));
        $this->assertSame(['domain' => null, 'expires' => null, 'note' => 'unknown'], $registry->read('nobody.org'));
        $this->assertSame(['domain' => null, 'expires' => null, 'note' => 'unreachable'], $registry->read('broken.org'));
    }

    public function testSaysSoWhenTheListCannotBeRead(): void
    {
        $registry = new Registry(new MockHttpClient(new MockResponse('', ['error' => 'no network'])), new ArrayAdapter());

        $this->assertSame('unreachable', $registry->read('example.org')['note']);
    }

    /**
     * @param array<string, string|int> $answers
     */
    private function registry(array $answers): Registry
    {
        $this->asked = [];

        return new Registry(new MockHttpClient(function (string $method, string $url) use ($answers): MockResponse {
            $this->asked[] = $url;
            $answer = Registry::LIST === $url ? self::LIST : $answers[$url] ?? 404;

            return \is_int($answer) ? new MockResponse('{}', ['http_code' => $answer]) : new MockResponse($answer);
        }), new ArrayAdapter());
    }
}
