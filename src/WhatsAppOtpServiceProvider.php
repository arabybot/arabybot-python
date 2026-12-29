<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp;

use ArabyBot\Laravel\ArabyBotServiceProvider;
use ArabyBot\LaravelWhatsApp\WhatsAppServiceProvider;
use ArabyBot\LaravelWhatsAppOtp\Http\ApiController;
use ArabyBot\LaravelWhatsAppOtp\Http\LoginController;
use Illuminate\Routing\Router;
use Illuminate\Support\ServiceProvider;

final class WhatsAppOtpServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->register(ArabyBotServiceProvider::class);
        $this->app->register(WhatsAppServiceProvider::class);
        $this->mergeConfigFrom(__DIR__ . '/../config/whatsapp-otp.php', 'whatsapp-otp');
    }

    public function boot(): void
    {
        $this->loadTranslationsFrom(__DIR__ . '/../lang', 'whatsapp-otp');
        $this->loadViewsFrom(__DIR__ . '/../resources/views', 'whatsapp-otp');
        if ($this->app->runningInConsole()) {
            $this->publishes([__DIR__ . '/../config/whatsapp-otp.php' => $this->app->configPath('whatsapp-otp.php')], 'whatsapp-otp-config');
            $this->publishes([__DIR__ . '/../lang' => $this->app->langPath('vendor/whatsapp-otp')], 'whatsapp-otp-lang');
            $this->publishes([__DIR__ . '/../resources/views' => $this->app->resourcePath('views/vendor/whatsapp-otp')], 'whatsapp-otp-views');
            $this->publishesMigrations([__DIR__ . '/../database/migrations' => $this->app->databasePath('migrations')], 'whatsapp-otp-migrations');
        }

        /* Two pages: the number, then the code. The first is called "login", where Laravel sends people who must sign in. */
        Router::macro('whatsappLogin', function (string $uri = '/login', string $name = 'login'): void {
            /** @var Router $this */
            $uri = rtrim($uri, '/');
            $this->middleware('guest')->group(function (Router $router) use ($uri, $name): void {
                $router->get($uri, [LoginController::class, 'phone'])->name($name);
                $router->post($uri, [LoginController::class, 'send'])->name("$name.send");
                $router->get("$uri/code", [LoginController::class, 'code'])->name("$name.code");
                $router->post("$uri/code", [LoginController::class, 'check'])->name("$name.check");
                $router->post("$uri/resend", [LoginController::class, 'resend'])->name("$name.resend");
            });
        });

        /* For a mobile app: POST …/send with the number, POST …/check with the code, and a Sanctum token comes back. */
        Router::macro('whatsappLoginApi', function (string $uri = '/login'): void {
            /** @var Router $this */
            $uri = rtrim($uri, '/');
            $this->post("$uri/send", [ApiController::class, 'send'])->name('whatsapp-otp.api.send');
            $this->post("$uri/check", [ApiController::class, 'check'])->name('whatsapp-otp.api.check');
        });
    }
}
