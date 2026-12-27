<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/**
 * Looks at one domain and says what it found, as short codes with their values. The sentences are in words/.
 *
 * A finding: code, level (ok, info, unknown, warn, bad), v (values for the sentence) and sometimes records to copy.
 */
final class Checks
{
    public const LEVELS = ['ok' => 0, 'info' => 1, 'unknown' => 2, 'warn' => 3, 'bad' => 4];

    private const SHOPIFY_A = '23.227.38.65';

    private const SHOPIFY_AAAA = '2620:127:f00f:5::';

    private const SHOPIFY_NAME = 'shops.myshopify.com';

    public function __construct(private Net $net, private Registry $registry) {}

    /**
     * @param  bool  $inStore  the store uses this name, so it has to lead to Shopify
     * @param  ?string  $ownDate  an end date the shop's owner wrote, for registries that publish none
     */
    public function look(string $name, bool $inStore, ?string $ownDate): array
    {
        $registry = $this->registry->read($name);
        $registered = $registry['domain'] ?? Name::registered($name);
        $ends = $registry['ends'] ?? $ownDate;
        $groups = ['registration' => $this->registration($registered, $registry, $ownDate)];
        // Visitors type a shop's name with "www." and without it, so both have to lead to the store.
        $hosts = $inStore && in_array($name, [$registered, 'www.'.$registered], true) ? [$name, $name === $registered ? 'www.'.$name : $registered] : [$name];
        foreach ($hosts as $i => $host) {
            $addresses = $this->addresses($host);
            if ($inStore) {
                $groups['store'] = [...$groups['store'] ?? [], ...self::softer($this->store($host, $registered, $addresses, $hosts), $i > 0)];
            } elseif (! $addresses['silent']) {
                $groups['store'] = [self::apart($host, $addresses)];
            }
            $groups['certificate'] = [...$groups['certificate'] ?? [], ...self::softer($this->certificate($host, $registered, $addresses, $inStore), $i > 0)];
        }
        [$groups['mail'], $mx] = $this->mail($registered, $inStore);

        $ns = $this->list($this->net->dns($registered, DNS_NS), 'target');
        $level = 'ok';
        foreach ($groups as $findings) {
            foreach ($findings as $finding) {
                $level = self::LEVELS[$finding['level']] > self::LEVELS[$level] ? $finding['level'] : $level;
            }
        }

        return [
            'registered' => $registered, 'level' => $level, 'ends' => $ends, 'own' => $registry['ends'] === null && $ownDate !== null,
            'days' => $ends === null ? null : self::days($ends), 'registrar' => $registry['registrar'], 'groups' => $groups, 'ns' => $ns, 'mx' => $mx,
        ];
    }

    public static function days(string $date): int
    {
        return (int) floor((strtotime($date.' 00:00:00 UTC') - strtotime(gmdate('Y-m-d').' 00:00:00 UTC')) / 86400);
    }

    public static function levelOfDays(int $days): string
    {
        return $days <= 7 ? 'bad' : ($days <= 30 ? 'warn' : 'ok');
    }

    private function registration(string $registered, array $registry, ?string $ownDate): array
    {
        $found = [];
        if ($registry['trouble'] !== '') {
            $found[] = self::finding($registry['trouble'], 'bad', ['name' => $registered]);
        }
        $ends = $registry['ends'] ?? $ownDate;
        if ($ends !== null) {
            $days = self::days($ends);
            $code = $days < 0 ? 'ended' : ($days <= 30 ? 'ends_soon' : 'ends_fine');
            $found[] = self::finding($code, self::levelOfDays($days), ['name' => $registered, 'date' => $ends, 'days' => abs($days)]);
        } elseif ($registry['note'] === 'unpublished') {
            $found[] = self::finding('no_date', 'info', ['ending' => substr((string) strrchr($registered, '.'), 1)]);
        } elseif ($registry['note'] === 'unknown') {
            $found[] = self::finding('not_found', 'warn', ['name' => $registered]);
        } else {
            $found[] = self::finding('no_answer', 'unknown');
        }

        return $found;
    }

    /** A name that somebody added by hand may belong to anything, so where it leads is told and never called a fault. */
    private static function apart(string $name, array $at): array
    {
        $all = [...$at['a'], ...$at['aaaa']];
        $away = array_filter($all, static fn (string $ip): bool => ! self::shopifys($ip));

        return $all !== [] && $away === [] ? self::finding('store_too', 'ok', ['name' => $name]) : self::finding('store_apart', 'info', ['name' => $name]);
    }

    /** @return array{a: list<string>, aaaa: list<string>, cname: ?string, silent: bool} */
    private function addresses(string $name): array
    {
        $a = $this->net->dns($name, DNS_A);
        $aaaa = $this->net->dns($name, DNS_AAAA);
        $cname = $this->net->dns($name, DNS_CNAME);

        return [
            'a' => $this->list($a, 'ip'), 'aaaa' => $this->list($aaaa, 'ipv6'),
            'cname' => $this->list($cname, 'target')[0] ?? null, 'silent' => $a === null && $aaaa === null,
        ];
    }

    private function store(string $name, string $registered, array $at, array $hosts): array
    {
        $records = $name === $registered
            ? [['A', '@', self::SHOPIFY_A], ['AAAA', '@', '2620:0127:f00f:5::']]
            : [['CNAME', substr($name, 0, -strlen($registered) - 1), self::SHOPIFY_NAME]];
        if ($at['silent']) {
            return [self::finding('dns_silent', 'unknown')];
        }
        if ($at['a'] === [] && $at['aaaa'] === []) {
            return [self::finding('store_none', 'bad', ['name' => $name], $records)];
        }
        $strange = array_values(array_filter($at['a'], fn (string $ip): bool => ! self::shopifys($ip)));
        $strange6 = array_values(array_filter($at['aaaa'], fn (string $ip): bool => ! self::shopifys($ip)));
        if ($strange === [] && $strange6 === []) {
            return [self::finding('store_ok', 'ok', ['name' => $name])];
        }
        $ours = count($strange) < count($at['a']);
        if (! $ours) {
            // One address is enough to ask: all of them are the same service. A site that opens there can be the store's own,
            // built outside Shopify, so that is something to look at and not a fault.
            $level = 'bad';
            if ($strange !== [] && Net::isPublic($strange[0])) {
                $front = $this->net->front($name, $strange[0]);
                if ($front['shopify']) {
                    return [self::finding('store_front', 'info', ['name' => $name])];
                }
                $level = $front['opens'] ? 'warn' : 'bad';
                if ($front['to'] !== null && $front['to'] !== $name && in_array($front['to'], $hosts, true)) {
                    return [self::finding('store_forward', 'ok', ['name' => $name, 'to' => $front['to']])];
                }
            }

            return [self::finding('store_elsewhere', $level, ['name' => $name, 'list' => self::few([...$strange, ...$strange6])], $records)];
        }

        return [self::finding('store_mixed', 'bad', ['name' => $name, 'list' => self::few([...$strange, ...$strange6])], $records)];
    }

    private static function shopifys(string $ip): bool
    {
        $bytes = inet_pton($ip);
        if (strlen($bytes) === 4) {
            $n = ip2long($ip);

            return $n >= ip2long('23.227.32.0') && $n <= ip2long('23.227.63.255');
        }

        return substr($bytes, 0, 6) === substr(inet_pton(self::SHOPIFY_AAAA), 0, 6);
    }

    private function certificate(string $name, string $registered, array $at, bool $inStore): array
    {
        $other = $inStore ? '' : '_other';
        $address = null;
        foreach ($at['a'] as $ip) {
            if (Net::isPublic($ip)) {
                $address = $ip;
                break;
            }
        }
        if ($address === null) {
            // This server speaks IPv4 only, so a site with nothing but an IPv6 address is left alone.
            return $inStore || $at['aaaa'] !== [] || $at['silent'] ? [] : [self::finding('cert_no_site', 'info', ['name' => $name])];
        }
        $seen = $this->net->certificate($name, $address);
        if ($seen['cert'] === null) {
            return [$seen['late'] ? self::finding('cert_late', 'unknown', ['name' => $name]) : self::finding('cert_none'.$other, $inStore ? 'bad' : 'warn', ['name' => $name]), ...$this->allowed($registered)];
        }
        $cert = $seen['cert'];
        $ends = gmdate('Y-m-d', (int) ($cert['validTo_time_t'] ?? 0));
        $days = self::days($ends);
        $issuer = $cert['issuer']['O'] ?? $cert['issuer']['CN'] ?? '';
        $v = ['name' => $name, 'date' => $ends, 'days' => abs($days), 'issuer' => is_array($issuer) ? implode(', ', $issuer) : (string) $issuer];
        if ($seen['trusted']) {
            // Shops and hosts renew a certificate by themselves, weeks before its end. A few days left means that this stopped.
            return [self::finding($days <= 10 ? 'cert_ends'.$other : 'cert_ok', $days <= 10 ? 'bad' : 'ok', $v)];
        }
        $names = [];
        foreach (explode(',', (string) ($cert['extensions']['subjectAltName'] ?? '')) as $entry) {
            if (str_starts_with(trim($entry), 'DNS:')) {
                $names[] = strtolower(trim(substr(trim($entry), 4)));
            }
        }
        $code = match (true) {
            (int) ($cert['validTo_time_t'] ?? 0) < time() => 'cert_ended',
            ! self::covers($names, $name) => 'cert_name',
            default => 'cert_untrusted',
        };

        return [self::finding($code.$other, 'bad', $v), ...$this->allowed($registered)];
    }

    /** The CAA records, which say who may make certificates for a domain, only matter when there is no good certificate. */
    private function allowed(string $registered): array
    {
        $who = [];
        foreach ($this->net->dns($registered, DNS_CAA) ?? [] as $record) {
            if (($record['tag'] ?? '') === 'issue') {
                $who[] = trim(explode(';', (string) ($record['value'] ?? ''))[0]) ?: ';';
            }
        }

        return $who === [] ? [] : [self::finding('caa', 'warn', ['name' => $registered, 'list' => implode(', ', array_unique($who))])];
    }

    private static function covers(array $names, string $host): bool
    {
        foreach ($names as $name) {
            if ($name === $host || (str_starts_with($name, '*.') && substr_count($host, '.') === substr_count($name, '.') && str_ends_with($host, substr($name, 1)))) {
                return true;
            }
        }

        return false;
    }

    /** @return array{0: list<array>, 1: list<string>} the findings and the servers that receive mail */
    private function mail(string $registered, bool $inStore): array
    {
        $answer = $this->net->dns($registered, DNS_MX);
        if ($answer === null) {
            return [[self::finding('dns_silent', 'unknown')], []];
        }
        $mx = array_values(array_filter($this->list($answer, 'target'), fn (string $host): bool => $host !== '' && $host !== '.'));
        $found = [$mx === [] ? self::finding('mx_none', 'info', ['name' => $registered]) : self::finding('mx_ok', 'ok', ['list' => implode(', ', array_slice($mx, 0, 3))])];

        $spf = array_values(preg_grep('/^v=spf1(?:\s|$)/i', $this->texts($registered)));
        if (count($spf) > 1) {
            $found[] = self::finding('spf_two', 'bad', ['name' => $registered, 'n' => count($spf)]);
        } elseif ($spf === []) {
            // A domain that sends nothing by itself needs none: Shopify's own records carry it for the store's messages.
            $found[] = self::finding($mx === [] ? 'spf_unneeded' : 'spf_none', $mx === [] ? 'info' : 'warn', ['name' => $registered]);
        } else {
            $asked = $this->questions($spf[0], 0);
            $found[] = match (true) {
                preg_match('/(?:^|\s)\+?all(?:\s|$)/i', $spf[0]) === 1 => self::finding('spf_open', 'bad', ['name' => $registered]),
                $asked > 10 => self::finding('spf_long', 'bad', ['name' => $registered, 'n' => $asked]),
                default => self::finding('spf_ok', 'ok', ['name' => $registered]),
            };
        }

        $dmarc = array_values(preg_grep('/^v=DMARC1\s*(?:;|$)/i', $this->texts('_dmarc.'.$registered)));
        $policy = count($dmarc) === 1 && preg_match('/;\s*p\s*=\s*(none|quarantine|reject)\s*(?:;|$)/i', $dmarc[0], $m) ? strtolower($m[1]) : null;
        $found[] = match (true) {
            $dmarc === [] => self::finding($inStore ? 'dmarc_none_store' : 'dmarc_none', $inStore || $mx !== [] || $spf !== [] ? 'warn' : 'info', ['name' => $registered], [['TXT', '_dmarc', 'v=DMARC1; p=none;']]),
            count($dmarc) > 1 => self::finding('dmarc_two', 'bad', ['name' => $registered, 'n' => count($dmarc)]),
            $policy === null => self::finding('dmarc_broken', 'bad', ['name' => $registered, 'text' => mb_strimwidth($dmarc[0], 0, 120, '…', 'UTF-8')], [['TXT', '_dmarc', 'v=DMARC1; p=none;']]),
            $policy === 'none' => self::finding('dmarc_watch', 'ok', ['name' => $registered]),
            default => self::finding('dmarc_ok', 'ok', ['name' => $registered, 'policy' => $policy]),
        };

        return [$found, $mx];
    }

    /** How many DNS questions a receiver has to ask to read this SPF record. More than ten and it gives up. */
    private function questions(string $record, int $depth): int
    {
        $n = 0;
        foreach (preg_split('/\s+/', trim($record)) as $part) {
            if (preg_match('/^[+?~-]?(?:a|mx|ptr|exists)(?:[:\/]|$)/i', $part)) {
                $n++;
            } elseif (preg_match('/^(?:[+?~-]?include:|redirect=)(\S+)$/i', $part, $m)) {
                $n++;
                if ($depth < 8 && ! str_contains($m[1], '%')) {
                    $next = array_values(preg_grep('/^v=spf1(?:\s|$)/i', $this->texts($m[1])));
                    $n += $next === [] ? 0 : $this->questions($next[0], $depth + 1);
                }
            }
            if ($n > 30) {
                break;
            }
        }

        return $n;
    }

    /** @return list<string> */
    private function texts(string $name): array
    {
        return array_map(fn (array $record): string => trim(implode('', (array) ($record['entries'] ?? [$record['txt'] ?? '']))), $this->net->dns($name, DNS_TXT) ?? []);
    }

    /** @return list<string> */
    private function list(?array $records, string $key): array
    {
        $found = array_map(fn (array $record): string => strtolower((string) ($record[$key] ?? '')), array_filter($records ?? [], fn (array $record): bool => isset($record[$key])));
        sort($found);

        return array_values(array_unique($found));
    }

    private static function few(array $list): string
    {
        return implode(', ', array_slice($list, 0, 3)).(count($list) > 3 ? ' …' : '');
    }

    /** The other spelling of the store's name matters, but the store is open without it. */
    private static function softer(array $findings, bool $second): array
    {
        return array_map(static fn (array $finding): array => $second && $finding['level'] === 'bad' ? ['level' => 'warn'] + $finding : $finding, $findings);
    }

    private static function finding(string $code, string $level, array $v = [], array $records = []): array
    {
        return ['code' => $code, 'level' => $level, 'v' => $v] + ($records === [] ? [] : ['records' => $records]);
    }
}
