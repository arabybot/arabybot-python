<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp;

use ArabyBot\ArabyBotException;
use RuntimeException;

/** A code that was not sent, or not accepted. The message is a sentence for the person, in the application's language. */
final class OtpRefused extends RuntimeException
{
    /**
     * @param string $reason wait, not_sent, wrong, expired, too_many, country or no_account
     * @param string $apiCode ArabyBot's own code, such as invalid_code or insufficient_balance
     */
    private function __construct(
        public readonly string $reason,
        public readonly string $apiCode,
        public readonly ?int $retryAfter = null,
        public readonly ?int $attemptsRemaining = null,
        ?ArabyBotException $previous = null,
    ) {
        $sentence = trans("whatsapp-otp::messages.$reason", ['seconds' => (string) $retryAfter]);
        parent::__construct(is_string($sentence) ? $sentence : $reason, 0, $previous);
    }

    public static function because(string $reason, ?int $retryAfter = null): self
    {
        return new self($reason, $reason, $retryAfter);
    }

    public static function sending(ArabyBotException $e): self
    {
        $reason = match ($e->getErrorCode()) {
            'country_not_served', 'country_new' => 'country',
            'cooldown', 'rate_limit_phone', 'pool_min_gap' => $e->getRetryAfter() === null ? 'not_sent' : 'wait',
            default => 'not_sent',
        };

        return new self($reason, $e->getErrorCode(), $e->getRetryAfter(), null, $e);
    }

    public static function checking(ArabyBotException $e): self
    {
        $reason = match ($e->getErrorCode()) {
            'expired', 'already_resolved', 'not_found' => 'expired',
            'too_many_attempts' => 'too_many',
            default => $e->getAttemptsRemaining() === 0 ? 'too_many' : 'wrong',
        };

        return new self($reason, $e->getErrorCode(), $e->getRetryAfter(), $e->getAttemptsRemaining(), $e);
    }

    /** Whether the fault is on your side (keys, balance, a stopped app, no connection) and not the person's. */
    public function isYours(): bool
    {
        return ! in_array($this->apiCode, [
            'wait', 'not_sent', 'wrong', 'expired', 'too_many', 'country', 'no_account',
            'cooldown', 'rate_limit_phone', 'pool_min_gap', 'invalid_phone', 'country_not_served', 'country_new', 'wa_send_failed',
            'invalid_code', 'already_resolved', 'not_found', 'too_many_attempts',
        ], true);
    }
}
