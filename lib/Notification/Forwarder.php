<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Notification;

use OCA\NotificationsWhatsApp\AppInfo\Application;
use OCA\NotificationsWhatsApp\BackgroundJob\SendMessage;
use OCA\NotificationsWhatsApp\Service\People;
use OCP\App\IAppManager;
use OCP\BackgroundJob\IJobList;
use OCP\IUserManager;
use OCP\L10N\IFactory;
use OCP\Notification\AlreadyProcessedException;
use OCP\Notification\IApp;
use OCP\Notification\IManager;
use OCP\Notification\IncompleteParsedNotificationException;
use OCP\Notification\INotification;
use Psr\Log\LoggerInterface;

/**
 * Hears every notification, next to the bell, and queues a message for the people who asked for one.
 */
class Forwarder implements IApp {
	public function __construct(
		private readonly IManager $notifications,
		private readonly People $people,
		private readonly IJobList $jobs,
		private readonly IFactory $languages,
		private readonly IUserManager $users,
		private readonly IAppManager $apps,
		private readonly LoggerInterface $logger,
	) {
	}

	#[\Override]
	public function notify(INotification $notification): void {
		$user = $notification->getUser();

		if (!$this->people->wants($user, $notification->getApp())) {
			return;
		}

		$language = $this->languages->getUserLanguage($this->users->get($user));

		try {
			// A copy: the original goes on to the bell and to the phone apps.
			$ready = $this->notifications->prepare(clone $notification, $language);
		} catch (AlreadyProcessedException|IncompleteParsedNotificationException|\InvalidArgumentException) {
			return;
		} catch (\Throwable $e) {
			$this->logger->warning('A notification of {source} could not be read for WhatsApp', ['app' => Application::APP_ID, 'source' => $notification->getApp(), 'exception' => $e]);
			return;
		}

		$details = $ready->getParsedMessage() !== ''
			? $ready->getParsedMessage()
			: (string)($this->apps->getAppInfo($notification->getApp(), false, $language)['name'] ?? $notification->getApp());

		$this->jobs->add(SendMessage::class, SendMessage::argument($user, $ready->getParsedSubject(), $details, $ready->getLink()));
	}

	#[\Override]
	public function markProcessed(INotification $notification): void {
	}

	#[\Override]
	public function getCount(INotification $notification): int {
		return 0;
	}
}
