<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Cron;

use ArabyHost\ContaoDomainExpiry\Watch;
use Contao\CoreBundle\Cron\Cron;
use Contao\CoreBundle\DependencyInjection\Attribute\AsCronJob;

#[AsCronJob('daily')]
class CheckCron
{
    public function __construct(private readonly Watch $watch)
    {
    }

    public function __invoke(string $scope): void
    {
        // Without a real cron job Contao runs this at the end of somebody's visit, so it stops early there and goes on
        // the next day.
        $this->watch->read(Cron::SCOPE_CLI === $scope ? 300 : 20);
        $this->watch->warn();
    }
}
