<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\BackgroundJob;

use OCA\NotificationsWhatsApp\AppInfo\Application;
use OCA\NotificationsWhatsApp\Service\ArabyBot;
use OCA\NotificationsWhatsApp\Service\People;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\BackgroundJob\IJobList;
use OCP\BackgroundJob\QueuedJob;
use Psr\Log\LoggerInterface;

/**
 * Sends one queued notification, outside the request that caused it.
 */
class SendMessage extends QueuedJob {
	/** Seconds to wait before each new try, when ArabyBot or WhatsApp is busy. */
	private const WAITS = [60, 600, 3600];

	public function __construct(
		ITimeFactory $time,
		private readonly IJobList $jobs,
		private readonly People $people,
		private readonly ArabyBot $arabyBot,
		private readonly LoggerInterface $logger,
	) {
		parent::__construct($time);
	}

	public static function argument(string $user, string $title, string $details, string $link): array {
		return [
			'user' => $user,
			'title' => ArabyBot::line($title, ArabyBot::TITLE_LENGTH),
			'details' => ArabyBot::line($details, ArabyBot::DETAILS_LENGTH),
			'link' => mb_strlen($link) <= ArabyBot::LINK_LENGTH ? $link : '',
			// The same in every try, so that nobody gets a message twice.
			'reference' => 'nc-' . bin2hex(random_bytes(12)),
			'tried' => 0,
		];
	}

	/**
	 * @param array{user: string, title: string, details: string, link: string, reference: string, tried: int} $argument
	 */
	#[\Override]
	protected function run($argument): void {
		$user = $argument['user'];
		$phone = $this->people->phone($user);

		if ($phone === '' || !$this->people->mayUse($user) || $this->people->isBusy($user)) {
			return;
		}

		if ($argument['tried'] === 0 && !$this->people->countMessage($user)) {
			return;
		}

		$answer = $this->arabyBot->send($phone, $argument['title'], trim($argument['details'] . ' ' . $argument['link']), $argument['reference']);

		if ($answer->sent) {
			return;
		}

		if ($answer->tryAgain && isset(self::WAITS[$argument['tried']])) {
			$wait = self::WAITS[$argument['tried']];
			$argument['tried']++;
			$this->jobs->scheduleAfter(self::class, $this->time->getTime() + $wait, $argument);
			return;
		}

		$this->logger->error('A WhatsApp message to {user} was not sent: {problem}', ['app' => Application::APP_ID, 'user' => $user, 'problem' => $answer->problem]);
	}
}
