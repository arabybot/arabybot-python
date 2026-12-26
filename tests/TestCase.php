<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\LaravelWhatsApp\WhatsAppServiceProvider;

abstract class TestCase extends \Orchestra\Testbench\TestCase
{
    protected function getPackageProviders($app): array
    {
        return [WhatsAppServiceProvider::class];
    }
}
