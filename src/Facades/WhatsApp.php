<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Facades;

use ArabyBot\ArabyBot;
use ArabyBot\Laravel\Notifications\ArabyBotChannel;
use ArabyBot\LaravelWhatsApp\Testing\WhatsAppFake;
use ArabyBot\Resources\WhatsApp as Api;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Facades\Facade;

/**
 * The send API, for messages that are not notifications.
 *
 * @method static array<string, mixed> sendTemplate(array<string, mixed> $message)
 * @method static array<string, mixed> sendText(array<string, mixed> $message)
 * @method static array<string, mixed> message(int|string $id)
 * @method static array<string, mixed> templates(?string $from = null)
 * @method static array<string, mixed> me()
 *
 * @see Api
 */
final class WhatsApp extends Facade
{
    /**
     * From here on nothing leaves the application: every message, also those of notifications and of the SDK itself,
     * goes to the fake that this method answers.
     */
    public static function fake(): WhatsAppFake
    {
        $fake = new WhatsAppFake();
        $app = self::getFacadeApplication() ?? throw new \LogicException('There is no application yet.');
        $app->instance(ArabyBot::class, new ArabyBot([
            'send_key' => 'abk_fake',
            'otp_public_key' => 'ab_otp_fake',
            'store_key' => 'abst_fake',
            'http' => $fake,
            'max_retries' => 0,
        ]));
        // Whatever was built with the real client before is built again.
        self::clearResolvedInstance(Api::class);
        \ArabyBot\Laravel\Facades\ArabyBot::clearResolvedInstance(ArabyBot::class);
        $app->forgetInstance(ArabyBotChannel::class);
        if ($app->resolved(ChannelManager::class)) {
            $app->make(ChannelManager::class)->forgetDrivers();
        }

        return $fake;
    }

    protected static function getFacadeAccessor(): string
    {
        return Api::class;
    }

    /** The client may be replaced at any moment, by fake() or by you. */
    protected static $cached = false;
}
