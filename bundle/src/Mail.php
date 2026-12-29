<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

use Contao\Config;
use Contao\CoreBundle\Framework\ContaoFramework;
use Contao\StringUtil;
use Doctrine\DBAL\Connection;
use Psr\Log\LoggerInterface;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;

/**
 * One email about every date that is close.
 */
class Mail
{
    public function __construct(
        private readonly ContaoFramework $framework,
        private readonly Connection $connection,
        private readonly MailerInterface $mailer,
        private readonly Words $words,
        private readonly LoggerInterface|null $logger,
        private readonly string $to,
    ) {
    }

    /**
     * @param list<array{name: string, what: string, expires: int}> $items the closest first
     */
    public function send(array $items): bool
    {
        $this->framework->initialize();
        $admin = $this->address((string) $this->framework->getAdapter(Config::class)->get('adminEmail'));
        $to = $this->address($this->to) ?: $admin;
        $names = implode(', ', array_column($items, 'name'));

        if ('' === $to) {
            $this->logger?->error($names.' will expire soon, and no email was sent: there is no administrator address in the Contao settings.');

            return false;
        }

        // The language of the back end user who has this address, or English.
        $language = (string) $this->connection->fetchOne('SELECT language FROM tl_user WHERE email = ? AND disable = 0 ORDER BY id', [$to]) ?: 'en';
        $lines = array_map(fn (array $item): string => '- '.$this->words->sentence($item, $language), $items);
        $subject = $this->words->sentence($items[0], $language);

        $email = (new Email())
            ->from($admin ?: $to)
            ->to($to)
            ->subject(rtrim($subject, '.'))
            ->text($this->words->say('mail_intro', [], $language)."\n\n".implode("\n", $lines)."\n\n".$this->words->say('mail_advice', [], $language)."\n")
        ;

        try {
            $this->mailer->send($email);
        } catch (\Throwable $e) {
            $this->logger?->error('The email about '.$names.' could not be sent: '.$e->getMessage());

            return false;
        }

        return true;
    }

    /**
     * "Ada <ada@example.org>" as "ada@example.org".
     */
    private function address(string $written): string
    {
        $address = (string) ($this->framework->getAdapter(StringUtil::class)->splitFriendlyEmail($written)[1] ?? '');

        return filter_var($address, FILTER_VALIDATE_EMAIL) ? $address : '';
    }
}
