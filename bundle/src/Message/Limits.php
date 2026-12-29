<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Message;

use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\RateLimiter\Storage\CacheStorage;

/**
 * A form is open to anyone and every message costs money, so there is a ceiling for each hour, and one for each number
 * that a visitor typed.
 */
final class Limits
{
    public function __construct(private readonly CacheItemPoolInterface $cache)
    {
    }

    /**
     * @return string why this message may not go, or nothing
     */
    public function refuse(int $gateway, string $phone, bool $visitor, int $perHour, int $perNumber): string
    {
        if ($visitor && $perNumber > 0 && !$this->take('number', $perNumber, '1 day', $gateway.' '.hash('sha256', $phone))) {
            return 'This number already got '.$perNumber.' messages in a day, which is the limit set in the gateway';
        }

        if ($perHour > 0 && !$this->take('hour', $perHour, '1 hour', (string) $gateway)) {
            return 'The limit of '.$perHour.' messages an hour that is set in the gateway is reached';
        }

        return '';
    }

    private function take(string $what, int $limit, string $interval, string $key): bool
    {
        // The limit is part of the name, so that a new number in the settings counts at once.
        $factory = new RateLimiterFactory(
            ['id' => 'arabybot_whatsapp_'.$what.'_'.$limit, 'policy' => 'fixed_window', 'limit' => $limit, 'interval' => $interval],
            new CacheStorage($this->cache),
        );

        return $factory->create($key)->consume()->isAccepted();
    }
}
