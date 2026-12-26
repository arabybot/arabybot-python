<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp;

use ArabyBot\ArabyBot;
use ArabyBot\Laravel\ArabyBotServiceProvider;
use ArabyBot\LaravelWhatsApp\Http\ReceiveWebhook;
use ArabyBot\LaravelWhatsApp\Http\VerifyWebhook;
use ArabyBot\Resources\WhatsApp;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Routing\Route;
use Illuminate\Routing\Router;
use Illuminate\Support\ServiceProvider;

/** Registered by Laravel's package discovery, next to the SDK's own provider, whose settings and client it uses. */
final class WhatsAppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->register(ArabyBotServiceProvider::class);
        $this->mergeConfigFrom(__DIR__ . '/../config/arabybot.php', 'arabybot');
        $this->app->bind(WhatsApp::class, static fn (Application $app): WhatsApp => $app->make(ArabyBot::class)->whatsapp);
        $this->app->bind(WhatsAppChannel::class, static function (Application $app): WhatsAppChannel {
            $setting = static function (string $name) use ($app): ?string {
                $value = $app->make(Repository::class)->get("arabybot.$name");

                return is_scalar($value) && (string) $value !== '' ? (string) $value : null;
            };

            return new WhatsAppChannel($app->make(ArabyBot::class), $setting('from'), $setting('country'));
        });
        $this->callAfterResolving(ChannelManager::class, static function (ChannelManager $manager, Application $app): void {
            $manager->extend('whatsapp', static fn (): WhatsAppChannel => $app->make(WhatsAppChannel::class));
        });
    }

    public function boot(): void
    {
        $this->loadTranslationsFrom(__DIR__ . '/../lang', 'laravel-whatsapp');
        if ($this->app->runningInConsole()) {
            $this->publishes([__DIR__ . '/../lang' => $this->app->langPath('vendor/laravel-whatsapp')], 'laravel-whatsapp-lang');
        }

        /*
         * Route::arabybotWebhook('/hooks/orders') receives signed webhooks and dispatches WebhookReceived for each.
         *
         * The second value is what sends them: "store" for orders, "codes" for verified one-time codes. The third is the
         * name of the setting that holds the secret, never the secret itself: `php artisan route:list` shows it.
         */
        Router::macro('arabybotWebhook', function (string $uri, string $source = 'store', ?string $secret = null): Route {
            /** @var Router $this */
            $secret ??= $source === 'codes' ? 'arabybot.otp_secret' : 'arabybot.webhook_secret';

            // A webhook has no session, no cookies and no CSRF token, so nothing of the "web" group is of use to it.
            return $this->post($uri, ReceiveWebhook::class)
                ->middleware(VerifyWebhook::class . ":$source,$secret")
                ->withoutMiddleware('web');
        });
    }
}
