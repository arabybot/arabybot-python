<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\Laravel\Notifications\ArabyBotMessage;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

final class OrderShipped extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $number, private readonly bool $wanted = true)
    {
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['whatsapp'];
    }

    public function toWhatsApp(object $notifiable): ?ArabyBotMessage
    {
        return $this->wanted
            ? ArabyBotMessage::template('order_shipped')->language('ar')->variables([$notifiable->name ?? 'ضيف', $this->number])
            : null;
    }
}
