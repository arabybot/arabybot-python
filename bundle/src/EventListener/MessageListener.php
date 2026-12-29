<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\EventListener;

use ArabyHost\ContaoDomainExpiry\Watch;
use ArabyHost\ContaoDomainExpiry\Words;
use Contao\CoreBundle\DependencyInjection\Attribute\AsHook;
use Contao\CoreBundle\Security\ContaoCorePermissions;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Component\Security\Core\Authorization\AuthorizationCheckerInterface;

/**
 * A line on the start page of the back end for every date that is close, for those who may open the list.
 */
#[AsHook('getSystemMessages')]
class MessageListener
{
    public function __construct(
        private readonly Watch $watch,
        private readonly Words $words,
        private readonly AuthorizationCheckerInterface $security,
        private readonly UrlGeneratorInterface $router,
    ) {
    }

    public function __invoke(): string
    {
        if (!$this->security->isGranted(ContaoCorePermissions::USER_CAN_ACCESS_MODULE, 'domain_expiry')) {
            return '';
        }

        $lines = [];

        foreach ($this->watch->close() as $item) {
            $lines[] = sprintf(
                '<p class="%s"><a href="%s">%s</a></p>',
                Watch::left($item['expires']) < 7 ? 'tl_error' : 'tl_info',
                htmlspecialchars($this->router->generate('contao_backend', ['do' => 'domain_expiry'])),
                htmlspecialchars($this->words->sentence($item)),
            );
        }

        return implode("\n", $lines);
    }
}
