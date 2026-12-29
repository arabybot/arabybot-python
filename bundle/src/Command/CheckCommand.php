<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\Command;

use ArabyHost\ContaoDomainExpiry\Address;
use ArabyHost\ContaoDomainExpiry\Watch;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand('domain-expiry:check', 'Reads when your domains and SSL certificates expire.')]
class CheckCommand extends Command
{
    private const NOTES = [
        '' => 'not read yet',
        'unpublished' => 'not published by the registry',
        'unknown' => 'no such domain',
        'unreachable' => 'the registry did not answer',
        'none' => 'no certificate',
    ];

    public function __construct(private readonly Watch $watch)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('mail', null, InputOption::VALUE_NONE, 'Also send the email, when a date reached one of your days')
            ->addOption('fail-under', null, InputOption::VALUE_REQUIRED, 'End with exit code 1 when a date is closer than this many days')
        ;
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $limit = $input->getOption('fail-under');

        if (null !== $limit && !ctype_digit((string) $limit)) {
            $io->error('--fail-under takes a number of days.');

            return Command::INVALID;
        }

        $this->watch->read(600, all: true);
        $rows = $this->watch->rows();

        if ([] === $rows) {
            $io->warning('There is no address to watch: no website root has a domain, and the list under System > Domain expiry is empty.');

            return Command::SUCCESS;
        }

        $io->table(['Address', 'Domain', 'Domain expires', 'Certificate expires'], array_map(static fn (array $row): array => [
            Address::readable($row['address']),
            Address::readable($row['domain']) ?: '-',
            self::cell($row['domain_expires'], $row['domain_note']),
            self::cell($row['certificate_expires'], $row['certificate_note']),
        ], $rows));

        if ($input->getOption('mail')) {
            $told = $this->watch->warn();
            $io->writeln([] === $told ? 'No email was needed.' : 'Email sent about '.implode(', ', $told).'.');
        }

        $first = $this->watch->dates()[0] ?? null;

        return null !== $limit && null !== $first && Watch::left($first['expires']) < (int) $limit ? Command::FAILURE : Command::SUCCESS;
    }

    private static function cell(int $expires, string $note): string
    {
        return 0 === $expires ? self::NOTES[$note] ?? $note : gmdate('Y-m-d', $expires).' ('.Watch::left($expires).' days)';
    }
}
