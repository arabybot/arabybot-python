<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** The two links in our messages, "turn on" and "stop". Each is signed for one shop and one address, so nobody can write one. */
final class Links
{
    private const DAYS = ['confirm' => 7, 'stop' => 400];

    public function __construct(private string $base, private string $key) {}

    public function make(string $what, string $shop, string $email, ?int $now = null): string
    {
        $until = ($now ?? time()) + self::DAYS[$what] * 86400;
        $text = rtrim(strtr(base64_encode(json_encode([$shop, $email, $until])), '+/', '-_'), '=');

        return $this->base.'/'.$what.'?t='.$text.'.'.$this->sign($what, $text);
    }

    /** @return array{0: string, 1: string}|null the shop and the address */
    public function read(string $what, string $token, ?int $now = null): ?array
    {
        [$text, $signature] = explode('.', $token, 2) + ['', ''];
        if ($text === '' || ! hash_equals($this->sign($what, $text), $signature)) {
            return null;
        }
        $parts = json_decode((string) base64_decode(strtr($text, '-_', '+/')), true);

        return is_array($parts) && count($parts) === 3 && $parts[2] > ($now ?? time()) ? [(string) $parts[0], (string) $parts[1]] : null;
    }

    private function sign(string $what, string $text): string
    {
        return hash_hmac('sha256', $what.'|'.$text, $this->key);
    }
}
