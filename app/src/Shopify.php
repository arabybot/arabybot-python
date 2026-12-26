<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** What has to be proven before anything is believed: who opened the page, and that a message really comes from Shopify. */
class Shopify
{
    private const SHOP = '/^[a-z0-9][a-z0-9-]{0,99}\.myshopify\.com$/';

    public function __construct(private string $clientId, private string $secret) {}

    public static function isShop(string $shop): bool
    {
        return preg_match(self::SHOP, $shop) === 1;
    }

    /** The shop an ID token was made for, or null when anything about the token is wrong. */
    public function shopOf(string $token, ?int $now = null): ?string
    {
        $now ??= time();
        $parts = explode('.', $token);
        if ($this->secret === '' || $this->clientId === '' || count($parts) !== 3 || strlen($token) > 4096) {
            return null;
        }
        foreach ($parts as $part) {
            if (preg_match('/^[A-Za-z0-9_-]+$/', $part) !== 1) {
                return null;
            }
        }
        [$head, $body, $signature] = array_map(self::decode(...), $parts);
        $head = json_decode($head, true);
        $claims = json_decode($body, true);
        if (! is_array($head) || ($head['alg'] ?? null) !== 'HS256' || ! is_array($claims)) {
            return null;
        }
        if (! hash_equals(hash_hmac('sha256', $parts[0].'.'.$parts[1], $this->secret, true), $signature)) {
            return null;
        }
        // Clocks differ by a few seconds between two companies.
        if (! is_int($claims['exp'] ?? null) || $claims['exp'] < $now - 5 || ! is_int($claims['nbf'] ?? null) || $claims['nbf'] > $now + 10) {
            return null;
        }
        $dest = is_string($claims['dest'] ?? null) ? $claims['dest'] : '';
        $shop = str_starts_with($dest, 'https://') ? substr($dest, 8) : '';
        if (($claims['aud'] ?? null) !== $this->clientId || ! self::isShop($shop) || ($claims['iss'] ?? null) !== 'https://'.$shop.'/admin') {
            return null;
        }

        return $shop;
    }

    /** A message from Shopify carries a signature over its exact text. */
    public function isFromShopify(string $body, string $signature): bool
    {
        return $this->secret !== '' && $signature !== '' && hash_equals(base64_encode(hash_hmac('sha256', $body, $this->secret, true)), $signature);
    }

    /**
     * The email address of the person who has the page open, when Shopify says that it is confirmed. The access that comes
     * with the answer is dropped at once: this app asks Shopify nothing from here.
     */
    public function emailOf(string $shop, string $token): ?string
    {
        $answer = $this->ask('https://'.$shop.'/admin/oauth/access_token', [
            'client_id' => $this->clientId, 'client_secret' => $this->secret,
            'grant_type' => 'urn:ietf:params:oauth:grant-type:token-exchange',
            'subject_token' => $token, 'subject_token_type' => 'urn:ietf:params:oauth:token-type:id_token',
            'requested_token_type' => 'urn:shopify:params:oauth:token-type:online-access-token',
        ]);
        $user = $answer['associated_user'] ?? null;
        $email = is_array($user) && ($user['email_verified'] ?? false) === true && is_string($user['email'] ?? null) ? trim($user['email']) : '';

        return filter_var($email, FILTER_VALIDATE_EMAIL) === false ? null : $email;
    }

    protected function ask(string $url, array $fields): ?array
    {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($fields), CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
            CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        ]);
        $text = curl_exec($curl);

        return is_string($text) && curl_getinfo($curl, CURLINFO_RESPONSE_CODE) === 200 ? json_decode($text, true) : null;
    }

    private static function decode(string $text): string
    {
        return (string) base64_decode(strtr($text, '-_', '+/').str_repeat('=', (4 - strlen($text) % 4) % 4), true);
    }
}
