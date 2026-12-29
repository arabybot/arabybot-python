<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Reading;

use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Asks a domain's own registry when it expires, over RDAP, the public service that replaced WHOIS.
 */
class Registry
{
    /** The list, kept by IANA, of the registry that answers for each ending. */
    public const LIST = 'https://data.iana.org/rdap/dns.json';

    private const TIMEOUT = 8;

    /** @var array<string, string>|null */
    private array|null $servers = null;

    public function __construct(
        private readonly HttpClientInterface $client,
        private readonly CacheInterface $cache,
    ) {
    }

    /**
     * @param string $name the domain itself, or any name under it
     *
     * @return array{domain: string|null, expires: int|null, note: string} the note is empty, or the reason there is no
     *                                                                     date: "unpublished" (the registry keeps it private), "unknown" (no such domain) or "unreachable"
     */
    public function read(string $name): array
    {
        $servers = $this->servers();
        $labels = explode('.', $name);
        $server = $servers[end($labels)] ?? null;

        if (null === $server) {
            return self::nothing([] === $servers ? 'unreachable' : 'unpublished');
        }

        $found = self::nothing('unknown');

        // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk
        // too, without a date, so an answer like that is only taken when no longer name has one.
        for ($take = 2; $take <= min(\count($labels), 4); ++$take) {
            $domain = implode('.', \array_slice($labels, -$take));
            [$status, $body] = $this->get($server.'domain/'.$domain);

            if (200 === $status && 'domain' === ($body['objectClassName'] ?? '')) {
                $expires = self::expiry($body);
                $found = ['domain' => $domain, 'expires' => $expires, 'note' => null === $expires ? 'unpublished' : ''];

                if (null !== $expires) {
                    return $found;
                }
            } elseif (!\in_array($status, [200, 400, 404, 422], true)) {
                return self::nothing('unreachable');
            }
        }

        return $found;
    }

    /**
     * @return array{domain: null, expires: null, note: string}
     */
    private static function nothing(string $note): array
    {
        return ['domain' => null, 'expires' => null, 'note' => $note];
    }

    /**
     * @param array<mixed> $body
     */
    private static function expiry(array $body): int|null
    {
        foreach ((array) ($body['events'] ?? []) as $event) {
            if (\is_array($event) && 'expiration' === ($event['eventAction'] ?? '')) {
                return strtotime((string) ($event['eventDate'] ?? '')) ?: null;
            }
        }

        return null;
    }

    /**
     * @return array<string, string> each ending and its registry's address; empty when the list cannot be read
     */
    private function servers(): array
    {
        return $this->servers ??= $this->cache->get('arabyhost_domain_expiry_registries', function (ItemInterface $item): array {
            $servers = [];

            foreach ((array) ($this->get(self::LIST)[1]['services'] ?? []) as $service) {
                $addresses = array_values(array_filter((array) ($service[1] ?? []), 'is_string'));
                $address = array_values(preg_grep('~^https://~', $addresses))[0] ?? $addresses[0] ?? null;

                foreach (null === $address ? [] : (array) ($service[0] ?? []) as $ending) {
                    $servers[strtolower((string) $ending)] = rtrim($address, '/').'/';
                }
            }

            // An empty answer is asked for again soon.
            $item->expiresAfter([] === $servers ? 60 : 7 * 86400);

            return $servers;
        });
    }

    /**
     * @return array{int, array<mixed>} the status, 0 when there was no answer, and the body
     */
    private function get(string $address): array
    {
        try {
            $response = $this->client->request('GET', $address, [
                'headers' => ['Accept' => 'application/rdap+json, application/json'],
                'timeout' => self::TIMEOUT,
                'max_duration' => 2 * self::TIMEOUT,
            ]);

            $status = $response->getStatusCode();
            $body = json_decode($response->getContent(false), true);
        } catch (ExceptionInterface) {
            return [0, []];
        }

        return [$status, \is_array($body) ? $body : []];
    }
}
