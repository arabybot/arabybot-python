<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Http;

use ArabyBot\LaravelWhatsAppOtp\OtpRefused;
use Illuminate\Cache\RateLimiter;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Http\Request;

/** Counts codes by number and by visitor before any of them costs money. */
final class Limits
{
    public function __construct(private readonly RateLimiter $limiter, private readonly Repository $config)
    {
    }

    /** @throws OtpRefused */
    public function sending(Request $request, string $phone): void
    {
        $this->hit('phone', 'limits.phone', $phone);
        $this->hit('visitor', 'limits.visitor', (string) $request->ip());
    }

    /** @throws OtpRefused */
    public function checking(Request $request): void
    {
        $this->hit('tries', 'tries', (string) $request->ip());
    }

    private function hit(string $kind, string $setting, string $who): void
    {
        $limit = $this->config->get("whatsapp-otp.$setting");
        if (! is_array($limit) || ! is_int($limit[0] ?? null) || ! is_int($limit[1] ?? null)) {
            return; // switched off with null
        }
        $key = "whatsapp-otp:$kind:" . sha1($who);
        if ($this->limiter->tooManyAttempts($key, $limit[0])) {
            throw OtpRefused::because('wait', $this->limiter->availableIn($key));
        }
        $this->limiter->hit($key, $limit[1] * 60);
    }
}
