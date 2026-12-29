<?php

declare(strict_types=1);

namespace Symfony\Component\DependencyInjection\Loader\Configurator;

use ArabyBot\ContaoWhatsapp\Gateway\WhatsappGateway;
use ArabyBot\ContaoWhatsapp\Message\Limits;
use ArabyBot\ContaoWhatsapp\Message\Sender;

return static function (ContainerConfigurator $container): void {
    $services = $container->services();
    $services->defaults()->autoconfigure();

    $services->set(Sender::class)
        ->args([service('http_client')])
    ;

    $services->set(Limits::class)
        ->args([service('cache.app')])
    ;

    // The Notification Center finds the gateway by its interface.
    $services->set(WhatsappGateway::class)
        ->args([service(Sender::class), service(Limits::class)])
    ;
};
