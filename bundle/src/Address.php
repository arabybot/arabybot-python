<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

/**
 * A website's address, as it is kept: "example.org", or "example.org:8443".
 */
final class Address
{
    /**
     * @return string|null null for what has no domain: an IP address, "localhost", a name inside a network
     */
    public static function clean(string $written): string|null
    {
        $written = trim($written);
        $parts = parse_url(str_contains($written, '://') ? $written : 'https://'.$written);
        $host = mb_strtolower(rtrim($parts['host'] ?? '', '.'));

        if (preg_match('/[^\x20-\x7e]/', $host)) {
            $host = \function_exists('idn_to_ascii') ? (string) idn_to_ascii($host, IDNA_NONTRANSITIONAL_TO_ASCII, INTL_IDNA_VARIANT_UTS46) : '';
        }

        $label = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';

        if (\strlen($host) > 253 || !preg_match("/^(?:$label\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/", $host)) {
            return null;
        }

        if (preg_match('/\.(?:local|localhost|test|example|invalid|internal|intranet|lan|home|corp|onion|arpa)$/', $host)) {
            return null;
        }

        $port = 'http' === ($parts['scheme'] ?? '') ? 443 : ($parts['port'] ?? 443);

        return 443 === $port ? $host : $host.':'.$port;
    }

    /**
     * Without the port.
     */
    public static function name(string $address): string
    {
        return explode(':', $address)[0];
    }

    /**
     * As people write it: "münchen.de" instead of "xn--mnchen-3ya.de".
     */
    public static function readable(string $address): string
    {
        $name = self::name($address);

        if (!str_contains($name, 'xn--') || !\function_exists('idn_to_utf8')) {
            return $address;
        }

        return (idn_to_utf8($name, IDNA_NONTRANSITIONAL_TO_UNICODE, INTL_IDNA_VARIANT_UTS46) ?: $name).substr($address, \strlen($name));
    }
}
