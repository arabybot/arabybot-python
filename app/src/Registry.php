<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** Asks a domain's own registry when it ends, over RDAP, the public service that replaced WHOIS. */
final class Registry
{
    /** Kept by IANA: which registry answers for which ending. */
    private const LIST = 'https://data.iana.org/rdap/dns.json';

    /** What a registry says about a domain that does not work or is about to be lost. The worst comes first. */
    private const TROUBLE = [
        'delete' => ['pending delete'],
        'redemption' => ['redemption period', 'pending restore'],
        'hold' => ['client hold', 'server hold'],
    ];

    /** @var array<string, string>|null */
    private ?array $servers = null;

    public function __construct(private Net $net, private Store $store) {}

    /** @return array{domain: ?string, ends: ?string, registrar: string, trouble: string, note: string} note: '', unpublished, unknown or silent */
    public function read(string $name): array
    {
        $none = ['domain' => null, 'ends' => null, 'registrar' => '', 'trouble' => '', 'note' => 'silent'];
        $labels = explode('.', $name);
        $server = $this->servers()[end($labels)] ?? null;
        if ($this->servers === []) {
            return $none;
        }
        if ($server === null) {
            return ['note' => 'unpublished'] + $none;
        }
        $found = ['note' => 'unknown'] + $none;

        // shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for co.uk too,
        // without a date, so an answer like that only counts when no longer name has one.
        for ($take = 2; $take <= min(count($labels), 4); $take++) {
            $domain = implode('.', array_slice($labels, -$take));
            [$status, $text] = $this->net->get($server.'domain/'.$domain);
            if (in_array($status, [400, 404, 422], true)) {
                continue;
            }
            $answer = json_decode($text, true);
            if ($status !== 200 || ! is_array($answer)) {
                return $found['domain'] ? $found : $none;
            }
            if (($answer['objectClassName'] ?? '') !== 'domain') {
                continue;
            }
            $ends = self::ends($answer);
            $found = ['domain' => $domain, 'ends' => $ends, 'registrar' => self::registrar($answer), 'trouble' => self::trouble($answer), 'note' => $ends === null ? 'unpublished' : ''];
            if ($ends !== null) {
                break;
            }
        }

        return $found;
    }

    private static function ends(array $answer): ?string
    {
        foreach ((array) ($answer['events'] ?? []) as $event) {
            if (is_array($event) && ($event['eventAction'] ?? '') === 'expiration' && ($time = date_create((string) ($event['eventDate'] ?? ''), timezone_open('UTC')))) {
                return $time->setTimezone(timezone_open('UTC'))->format('Y-m-d');
            }
        }

        return null;
    }

    private static function registrar(array $answer): string
    {
        foreach ((array) ($answer['entities'] ?? []) as $entity) {
            if (is_array($entity) && in_array('registrar', (array) ($entity['roles'] ?? []), true)) {
                foreach ((array) ($entity['vcardArray'][1] ?? []) as $line) {
                    if (is_array($line) && ($line[0] ?? '') === 'fn' && is_string($line[3] ?? null)) {
                        return mb_substr(trim($line[3]), 0, 100, 'UTF-8');
                    }
                }
            }
        }

        return '';
    }

    private static function trouble(array $answer): string
    {
        $status = array_map('strtolower', array_filter((array) ($answer['status'] ?? []), 'is_string'));
        foreach (self::TROUBLE as $trouble => $words) {
            if (array_intersect($words, $status)) {
                return $trouble;
            }
        }

        return '';
    }

    /** @return array<string, string> the ending and its registry's address, kept for a week */
    private function servers(): array
    {
        if ($this->servers !== null) {
            return $this->servers;
        }
        $kept = $this->store->recall('rdap', 7 * 86400);
        if ($kept !== null) {
            return $this->servers = $kept;
        }
        $this->servers = [];
        [$status, $text] = $this->net->get(self::LIST);
        $list = $status === 200 ? json_decode($text, true) : null;
        foreach ((array) ($list['services'] ?? []) as $service) {
            $addresses = array_values(preg_grep('~^https://~', array_filter((array) ($service[1] ?? []), 'is_string')));
            foreach ($addresses === [] ? [] : (array) ($service[0] ?? []) as $ending) {
                $this->servers[strtolower((string) $ending)] = rtrim($addresses[0], '/').'/';
            }
        }
        if ($this->servers !== []) {
            $this->store->remember('rdap', $this->servers);
        } else {
            $this->servers = $this->store->recall('rdap', PHP_INT_MAX) ?? [];
        }

        return $this->servers;
    }
}
