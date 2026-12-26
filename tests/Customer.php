<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use Illuminate\Foundation\Auth\User;
use Illuminate\Notifications\Notifiable;

/**
 * @property string|null $phone
 * @property string $name
 */
final class Customer extends User
{
    use Notifiable;

    protected $guarded = [];

    public function routeNotificationForWhatsApp(): ?string
    {
        return $this->phone;
    }
}
