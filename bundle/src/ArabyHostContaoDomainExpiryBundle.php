<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

use Symfony\Component\Config\Definition\Configurator\DefinitionConfigurator;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;
use Symfony\Component\HttpKernel\Bundle\AbstractBundle;

final class ArabyHostContaoDomainExpiryBundle extends AbstractBundle
{
    protected string $extensionAlias = 'domain_expiry';

    public function configure(DefinitionConfigurator $definition): void
    {
        $definition->rootNode()
            ->children()
                ->arrayNode('days')
                    ->info('How many days before a domain expires an email is sent.')
                    ->integerPrototype()->min(0)->end()
                    ->defaultValue([30, 14, 7, 3, 1])
                ->end()
                ->arrayNode('certificate_days')
                    ->info('The same for certificates. Most renew by themselves about a month before, so a large number would worry you for nothing.')
                    ->integerPrototype()->min(0)->end()
                    ->defaultValue([7, 3, 1])
                ->end()
                ->scalarNode('to')
                    ->info('Who receives the email. Empty means the administrator address in the Contao settings.')
                    ->defaultValue('')
                ->end()
            ->end()
        ;
    }

    /**
     * @param array{days: list<int>, certificate_days: list<int>, to: string|null} $config
     */
    public function loadExtension(array $config, ContainerConfigurator $container, ContainerBuilder $builder): void
    {
        $container->parameters()
            ->set('domain_expiry.days', $config['days'])
            ->set('domain_expiry.certificate_days', $config['certificate_days'])
            ->set('domain_expiry.to', (string) $config['to'])
        ;

        $container->import('../config/services.php');
    }
}
