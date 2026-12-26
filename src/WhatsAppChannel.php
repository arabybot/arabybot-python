<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp;

use ArabyBot\ArabyBot;
use ArabyBot\ArabyBotException;
use ArabyBot\Laravel\Notifications\ArabyBotMessage;
use Illuminate\Notifications\Notification;
use LogicException;

/**
 * The `whatsapp` channel: sends what a notification's `toWhatsApp()` answers.
 *
 * ```php
 * public function toWhatsApp(object $notifiable): ArabyBotMessage
 * {
 *     return ArabyBotMessage::template('order_shipped')->language('ar')->variables([$notifiable->name, $this->order->number]);
 * }
 * ```
 */
final readonly class WhatsAppChannel
{
    public function __construct(private ArabyBot $client, private ?string $from = null, private ?string $country = null)
    {
    }

    /**
     * @return array<string, mixed>|null the answer (`id`, `status`), or null when there was nothing or nobody to send to
     *
     * @throws ArabyBotException when the message was refused, so that a queued notification counts as failed
     */
    public function send(object $notifiable, Notification $notification): ?array
    {
        if (! method_exists($notification, 'toWhatsApp')) {
            throw new LogicException($notification::class . ' has no toWhatsApp() method.');
        }
        $message = $notification->toWhatsApp($notifiable);
        if ($message === null) {
            return null;
        }
        if (! $message instanceof ArabyBotMessage) {
            throw new LogicException($notification::class . '::toWhatsApp() must answer an ' . ArabyBotMessage::class . ' or null.');
        }
        $route = method_exists($notifiable, 'routeNotificationFor') ? $notifiable->routeNotificationFor('whatsapp', $notification) : null;
        $body = $message->toArray(is_scalar($route) || $route instanceof PhoneNumber ? (string) $route : '', $this->from);
        $to = is_string($body['to']) ? trim($body['to']) : '';
        if ($to === '') {
            return null;
        }
        $body['to'] = PhoneNumber::read($to, $this->country)?->digits() ?? $to;
        // Laravel keeps this id when a queue runs the same notification again, so a second try sends no second message.
        $body['reference'] ??= $notification->id;

        /** @var array{to: string, template: string, text: string} $body */
        return $message->isTemplate() ? $this->client->whatsapp->sendTemplate($body) : $this->client->whatsapp->sendText($body);
    }
}
