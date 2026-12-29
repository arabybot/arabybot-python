<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp;

/** A code on its way. Keep the id: with it and what the person types, check() answers the number. */
final readonly class SentCode
{
    public function __construct(
        public string $id,
        public string $phone,
        public int $expiresIn,
    ) {
    }
}
