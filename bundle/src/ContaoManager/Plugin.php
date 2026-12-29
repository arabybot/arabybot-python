<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\ContaoManager;

use ArabyBot\ContaoWhatsapp\ArabyBotContaoWhatsappBundle;
use Contao\CoreBundle\ContaoCoreBundle;
use Contao\ManagerPlugin\Bundle\BundlePluginInterface;
use Contao\ManagerPlugin\Bundle\Config\BundleConfig;
use Contao\ManagerPlugin\Bundle\Parser\ParserInterface;
use Terminal42\NotificationCenterBundle\Terminal42NotificationCenterBundle;

final class Plugin implements BundlePluginInterface
{
    public function getBundles(ParserInterface $parser): array
    {
        return [
            BundleConfig::create(ArabyBotContaoWhatsappBundle::class)
                ->setLoadAfter([ContaoCoreBundle::class, Terminal42NotificationCenterBundle::class]),
        ];
    }
}
