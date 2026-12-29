<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Facades;

use ArabyBot\ArabyBot;
use ArabyBot\LaravelWhatsAppOtp\Testing\WhatsAppOtpFake;
use ArabyBot\LaravelWhatsAppOtp\WhatsAppOtp as Api;
use Illuminate\Support\Facades\Facade;

/**
 * @method static \ArabyBot\LaravelWhatsAppOtp\SentCode send(string $phone, ?string $language = null)
 * @method static \ArabyBot\LaravelWhatsAppOtp\SentCode resend(\ArabyBot\LaravelWhatsAppOtp\SentCode|string $code, string $phone = '')
 * @method static string check(\ArabyBot\LaravelWhatsAppOtp\SentCode|string $code, string $typed)
 *
 * @see Api
 */
final class WhatsAppOtp extends Facade
{
    /** The client may be replaced at any moment, by fake() or by you. */
    protected static $cached = false;

    /** From here on no code leaves the application, and every number accepts the code 123456, or the one you name. */
    public static function fake(string $code = '123456'): WhatsAppOtpFake
    {
        $fake = new WhatsAppOtpFake($code);
        $app = self::getFacadeApplication() ?? throw new \LogicException('There is no application yet.');
        $app->instance(ArabyBot::class, new ArabyBot([
            'send_key' => 'abk_fake',
            'otp_public_key' => 'ab_otp_fake',
            'otp_secret' => 'sk_otp_fake',
            'http' => $fake,
            'max_retries' => 0,
        ]));
        \ArabyBot\Laravel\Facades\ArabyBot::clearResolvedInstance(ArabyBot::class);

        return $fake;
    }

    protected static function getFacadeAccessor(): string
    {
        return Api::class;
    }
}
