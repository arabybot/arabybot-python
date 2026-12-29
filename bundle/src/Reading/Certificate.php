<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Reading;

/**
 * Reads the certificate that a website shows to its visitors.
 */
class Certificate
{
    private const TIMEOUT = 8;

    /**
     * @param string $address "example.org" or "example.org:8443"
     *
     * @return array{expires: int|null, note: string} the note is empty, or "none" when no certificate could be read
     */
    public function read(string $address): array
    {
        [$name, $port] = explode(':', $address) + [1 => '443'];

        // The date of an expired or wrong certificate is exactly what is wanted, so it is not refused here. Nothing is sent.
        $context = stream_context_create(['ssl' => [
            'capture_peer_cert' => true,
            'verify_peer' => false,
            'verify_peer_name' => false,
            'SNI_enabled' => true,
            'peer_name' => $name,
        ]]);

        $connection = @stream_socket_client("ssl://$name:$port", $code, $reason, self::TIMEOUT, STREAM_CLIENT_CONNECT, $context);

        if (false === $connection) {
            return ['expires' => null, 'note' => 'none'];
        }

        $options = stream_context_get_params($connection)['options'];
        fclose($connection);
        $certificate = isset($options['ssl']['peer_certificate']) ? openssl_x509_parse($options['ssl']['peer_certificate']) : false;

        return empty($certificate['validTo_time_t'])
            ? ['expires' => null, 'note' => 'none']
            : ['expires' => (int) $certificate['validTo_time_t'], 'note' => ''];
    }
}
