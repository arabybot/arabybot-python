<?php

namespace App;

use Contao\CoreBundle\Framework\ContaoFramework;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Terminal42\NotificationCenterBundle\NotificationCenter;

#[AsCommand('app:send')]
class SendCommand extends Command
{
    public function __construct(private NotificationCenter $center, private ContaoFramework $framework) { parent::__construct(); }

    protected function configure(): void { $this->addArgument('phone', InputArgument::REQUIRED)->addArgument('name', InputArgument::REQUIRED); }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->framework->initialize();
        $receipts = $this->center->sendNotification(1, ['form_phone' => $input->getArgument('phone'), 'form_name' => $input->getArgument('name'), 'form_page' => 'Contact'], 'en');
        foreach ($receipts as $receipt) { $output->writeln($receipt->wasDelivered() ? 'delivered' : 'not delivered: '.$receipt->getException()->getMessage()); }

        return 0;
    }
}
