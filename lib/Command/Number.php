<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Command;

use OCA\NotificationsWhatsApp\Service\ArabyBot;
use OCA\NotificationsWhatsApp\Service\People;
use OCP\IUserManager;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Lets an administrator set numbers the company already knows, without the confirming message.
 */
class Number extends Command {
	public function __construct(
		private readonly People $people,
		private readonly IUserManager $users,
	) {
		parent::__construct();
	}

	#[\Override]
	protected function configure(): void {
		$this->setName('notifications_whatsapp:number')
			->setDescription('Show, set or delete the WhatsApp number of a person')
			->addArgument('user', InputArgument::REQUIRED, 'The account\'s name')
			->addArgument('phone', InputArgument::OPTIONAL, 'The number with its country code. It counts as confirmed')
			->addOption('delete', null, InputOption::VALUE_NONE, 'Delete the number');
	}

	#[\Override]
	protected function execute(InputInterface $input, OutputInterface $output): int {
		$user = $this->users->get((string)$input->getArgument('user'))?->getUID();

		if ($user === null) {
			$output->writeln('<error>There is no such account.</error>');
			return self::FAILURE;
		}

		if ($input->getOption('delete')) {
			$this->people->forget($user);
		} elseif ($input->getArgument('phone') !== null) {
			$phone = ArabyBot::phone((string)$input->getArgument('phone'));

			if ($phone === '') {
				$output->writeln('<error>Write the number with its country code, such as 201001234567.</error>');
				return self::FAILURE;
			}

			$this->people->setPhone($user, $phone);
		}

		$output->writeln($this->people->phone($user) ?: 'No number');

		return self::SUCCESS;
	}
}
