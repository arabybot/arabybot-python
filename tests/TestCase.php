<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\LaravelWhatsApp\WhatsAppServiceProvider;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

abstract class TestCase extends \Orchestra\Testbench\TestCase
{
    protected function getPackageProviders($app): array
    {
        return [WhatsAppServiceProvider::class];
    }

    protected function defineDatabaseMigrations(): void
    {
        Schema::create('customers', static function (Blueprint $table): void {
            $table->id();
            $table->string('name')->default('Sara');
            $table->string('phone')->nullable();
            $table->timestamps();
        });
    }
}
