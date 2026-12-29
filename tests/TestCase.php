<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Tests;

use ArabyBot\LaravelWhatsAppOtp\Accounts;
use ArabyBot\LaravelWhatsAppOtp\WhatsAppOtpServiceProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\SanctumServiceProvider;

abstract class TestCase extends \Orchestra\Testbench\TestCase
{
    use RefreshDatabase;

    protected function getPackageProviders($app): array
    {
        return [WhatsAppOtpServiceProvider::class, SanctumServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $app['config']->set('app.key', 'base64:' . base64_encode(str_repeat('k', 32)));
        $app['config']->set('database.default', 'testing');
        $app['config']->set('auth.providers.users.model', User::class);
    }

    protected function defineDatabaseMigrations(): void
    {
        $this->loadMigrationsFrom(\Orchestra\Testbench\default_migration_path());
        $this->loadMigrationsFrom(dirname(__DIR__) . '/vendor/laravel/sanctum/database/migrations');
        $this->loadMigrationsFrom(dirname(__DIR__) . '/database/migrations');
    }

    protected function defineWebRoutes($router): void
    {
        Route::whatsappLogin();
        Route::get('/', static fn (): string => 'home');
        Route::get('/orders', static fn (): string => 'orders')->middleware('auth');
    }

    protected function defineRoutes($router): void
    {
        Route::prefix('api')->group(static function (): void {
            Route::whatsappLoginApi();
            Route::get('/me', static fn (): mixed => request()->user())->middleware('auth:sanctum');
        });
    }

    protected function tearDown(): void
    {
        Accounts::using(null);
        parent::tearDown();
    }
}
