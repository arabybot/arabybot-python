<?php

declare(strict_types=1);

namespace Symfony\Component\DependencyInjection\Loader\Configurator;

use ArabyHost\ContaoDomainExpiry\Command\CheckCommand;
use ArabyHost\ContaoDomainExpiry\Cron\CheckCron;
use ArabyHost\ContaoDomainExpiry\EventListener\ListListener;
use ArabyHost\ContaoDomainExpiry\EventListener\MessageListener;
use ArabyHost\ContaoDomainExpiry\Mail;
use ArabyHost\ContaoDomainExpiry\Reading\Certificate;
use ArabyHost\ContaoDomainExpiry\Reading\Registry;
use ArabyHost\ContaoDomainExpiry\Store;
use ArabyHost\ContaoDomainExpiry\Watch;
use ArabyHost\ContaoDomainExpiry\Words;

return static function (ContainerConfigurator $container): void {
    $services = $container->services();
    $services->defaults()->autoconfigure();

    $services->set(Store::class)->args([service('database_connection')]);
    $services->set(Registry::class)->args([service('http_client'), service('cache.app')]);
    $services->set(Certificate::class);
    $services->set(Words::class)->args([service('translator')]);

    $services->set(Mail::class)->args([
        service('contao.framework'),
        service('database_connection'),
        service('mailer'),
        service(Words::class),
        service('monolog.logger.contao.error')->nullOnInvalid(),
        param('domain_expiry.to'),
    ]);

    $services->set(Watch::class)->args([
        service(Store::class),
        service(Registry::class),
        service(Certificate::class),
        service(Mail::class),
        param('domain_expiry.days'),
        param('domain_expiry.certificate_days'),
    ]);

    $services->set(CheckCron::class)->args([service(Watch::class)]);
    $services->set(CheckCommand::class)->args([service(Watch::class)]);
    $services->set(ListListener::class)->args([service(Watch::class), service(Words::class), service('request_stack')]);
    $services->set(MessageListener::class)->args([service(Watch::class), service(Words::class), service('security.helper'), service('router')]);
};
