<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** Everything that leaves this server: DNS questions, the registries' answers, and one look at a site's front door. */
class Net
{
    private const AGENT = 'ArabyHost-Domain-Watch/1.0 (+https://arabyhost.com/en/guides/shopify-domain-problems/)';

    /** @return list<array<string, mixed>>|null null when nobody answered */
    public function dns(string $name, int $type): ?array
    {
        $answer = @dns_get_record($name, $type);

        return $answer === false ? null : $answer;
    }

    /** @return array{0: int, 1: string} the status, 0 when nobody answered, and the text */
    public function get(string $url): array
    {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 12, CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_REDIR_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_USERAGENT => self::AGENT,
            CURLOPT_HTTPHEADER => ['Accept: application/rdap+json, application/json'],
        ]);
        $text = curl_exec($curl);

        return [(int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE), is_string($text) ? $text : ''];
    }

    /**
     * What a site's own answer says: that it comes from Shopify, whatever stands in front of it, and where it sends visitors.
     *
     * @return array{shopify: bool, to: ?string, opens: bool}
     */
    public function front(string $host, string $address): array
    {
        $said = ['shopify' => false, 'to' => null, 'opens' => false];
        foreach (['https' => 443, 'http' => 80] as $scheme => $port) {
            $curl = curl_init($scheme.'://'.$host.'/');
            curl_setopt_array($curl, [
                CURLOPT_NOBODY => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_USERAGENT => self::AGENT,
                CURLOPT_RESOLVE => [$host.':'.$port.':'.$address], CURLOPT_SSL_VERIFYPEER => false, CURLOPT_SSL_VERIFYHOST => 0,
                CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$said): int {
                    $said['shopify'] = $said['shopify'] || preg_match('/^(?:x-shopid|x-sorting-hat-shopid|powered-by:\s*shopify)/i', $line) === 1;
                    if (preg_match('~^location:\s*https?://([^/?#:\s]+)~i', $line, $m)) {
                        $said['to'] = Name::clean($m[1]);
                    }

                    return strlen($line);
                },
            ]);
            curl_exec($curl);
            $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
            if ($status > 0) {
                // A site that turns away programs is still a site.
                $said['opens'] = $status < 500 && $status !== 404;
                break;
            }
        }

        return $said;
    }

    /**
     * One TLS greeting on port 443, the way a browser does it.
     *
     * @return array{trusted: bool, late: bool, cert: array<string, mixed>|null}
     */
    public function certificate(string $host, string $address): array
    {
        $began = microtime(true);
        foreach ([true, false] as $strict) {
            $context = stream_context_create(['ssl' => [
                'capture_peer_cert' => true, 'verify_peer' => $strict, 'verify_peer_name' => $strict, 'allow_self_signed' => ! $strict,
                'SNI_enabled' => true, 'peer_name' => $host,
            ]]);
            $target = 'ssl://'.(str_contains($address, ':') ? '['.$address.']' : $address).':443';
            $socket = @stream_socket_client($target, $code, $error, 8, STREAM_CLIENT_CONNECT, $context);
            if ($socket !== false) {
                $cert = stream_context_get_params($socket)['options']['ssl']['peer_certificate'] ?? null;
                fclose($socket);

                return ['trusted' => $strict, 'late' => false, 'cert' => $cert ? (openssl_x509_parse($cert) ?: null) : null];
            }
        }

        return ['trusted' => false, 'late' => microtime(true) - $began >= 7.5, 'cert' => null];
    }

    public static function isPublic(string $address): bool
    {
        return filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE | FILTER_FLAG_GLOBAL_RANGE) !== false;
    }
}
