<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp;

/** A webhook whose signature is right. Listen for it, in a queue when the work takes more than a moment. */
final readonly class WebhookReceived
{
    /**
     * @param string $name such as order.created, order.updated or otp.verified
     * @param array<string, mixed> $data the whole body, with the order in `order`
     * @param string $delivery the id of this delivery, or an empty string when it has none
     */
    public function __construct(public string $name, public array $data, public string $delivery)
    {
    }
}
