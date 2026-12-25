<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Service;

use OCA\NotificationsWhatsApp\AppInfo\Application;
use OCP\App\IAppManager;
use OCP\AppFramework\Services\IAppConfig;
use OCP\AppFramework\Utility\ITimeFactory;
use OCP\Config\IUserConfig;
use OCP\IGroupManager;
use OCP\Notification\IManager;
use OCP\Security\ISecureRandom;
use OCP\UserStatus\IManager as IUserStatusManager;
use OCP\UserStatus\IUserStatus;

/**
 * What each person chose: the number, once it is confirmed, and the apps that may write to it.
 */
class People {
	/** A busy Talk room would send a message for every line of the chat. */
	public const OFF_AT_FIRST = ['spreed'];
	public const MESSAGES_A_DAY = 50;

	private const CONFIRM_WITHIN = 86400;

	public function __construct(
		private readonly IUserConfig $userConfig,
		private readonly IAppConfig $config,
		private readonly IGroupManager $groups,
		private readonly IAppManager $apps,
		private readonly IManager $notifications,
		private readonly IUserStatusManager $statuses,
		private readonly ISecureRandom $random,
		private readonly ITimeFactory $time,
	) {
	}

	public function phone(string $user): string {
		return $this->userConfig->getValueString($user, Application::APP_ID, 'phone');
	}

	/** The number that waits for a tap on its link, or an empty text. */
	public function waitingPhone(string $user): string {
		return $this->waiting($user)['phone'] ?? '';
	}

	public function wants(string $user, string $source): bool {
		return $this->phone($user) !== '' && !in_array($source, $this->off($user), true) && $this->mayUse($user);
	}

	public function mayUse(string $user): bool {
		$groups = $this->allowedGroups();

		return $groups === [] || array_filter($groups, fn (string $group): bool => $this->groups->isInGroup($user, $group)) !== [];
	}

	/** @return string[] the groups that may use WhatsApp; nobody is left out when it is empty */
	public function allowedGroups(): array {
		return $this->config->getAppValueArray('groups', [], true);
	}

	/** Do not disturb means the phone too. */
	public function isBusy(string $user): bool {
		$status = $this->statuses->getUserStatuses([$user])[$user] ?? null;

		return $status instanceof IUserStatus && $status->getStatus() === IUserStatus::DND;
	}

	/** Keeps the number aside and returns the secret part of the link that confirms it. */
	public function askToConfirm(string $user, string $phone): string {
		$secret = $this->random->generate(40, ISecureRandom::CHAR_ALPHANUMERIC);
		$this->userConfig->setValueArray($user, Application::APP_ID, 'waiting', [
			'phone' => $phone,
			'secret' => hash('sha256', $secret),
			'until' => $this->time->getTime() + self::CONFIRM_WITHIN,
		], true);

		return $secret;
	}

	public function isWaitingFor(string $user, string $secret): bool {
		$waiting = $this->waiting($user);

		return $waiting !== [] && hash_equals($waiting['secret'], hash('sha256', $secret));
	}

	public function confirm(string $user): void {
		$this->setPhone($user, $this->waitingPhone($user));
	}

	public function setPhone(string $user, string $phone): void {
		$this->userConfig->setValueString($user, Application::APP_ID, 'phone', $phone);
		$this->userConfig->deleteUserConfig($user, Application::APP_ID, 'waiting');
	}

	public function forget(string $user): void {
		$this->userConfig->deleteUserConfig($user, Application::APP_ID, 'phone');
		$this->userConfig->deleteUserConfig($user, Application::APP_ID, 'waiting');
	}

	/** @return string[] the apps whose notifications stay in Nextcloud */
	public function off(string $user): array {
		return $this->userConfig->getValueArray($user, Application::APP_ID, 'off', self::OFF_AT_FIRST);
	}

	/** @param string[] $on the apps that may write; every other app that is known now is turned off */
	public function turnOn(string $user, array $on): void {
		$known = array_keys($this->sources());
		$hidden = array_diff($this->off($user), $known);
		$this->userConfig->setValueArray($user, Application::APP_ID, 'off', array_values(array_merge($hidden, array_diff($known, $on))));
	}

	/** @return array<string, string> the apps that send notifications here, and their names */
	public function sources(): array {
		$sources = [];

		foreach ($this->notifications->getNotifiers() as $notifier) {
			if ($this->apps->isEnabledForAnyone($notifier->getID())) {
				$sources[$notifier->getID()] = $notifier->getName();
			}
		}

		asort($sources, SORT_NATURAL | SORT_FLAG_CASE);

		return $sources;
	}

	/** Counts a message that is about to go out. False when the person already had as many as the administrator allows. */
	public function countMessage(string $user): bool {
		$today = $this->time->getDateTime()->format('Y-m-d');
		$sent = $this->userConfig->getValueArray($user, Application::APP_ID, 'sent', [], true);
		$count = ($sent['day'] ?? '') === $today ? (int)$sent['count'] : 0;

		if ($count >= $this->messagesADay()) {
			return false;
		}

		$this->userConfig->setValueArray($user, Application::APP_ID, 'sent', ['day' => $today, 'count' => $count + 1], true);

		return true;
	}

	public function messagesADay(): int {
		return $this->config->getAppValueInt('messages_a_day', self::MESSAGES_A_DAY, true);
	}

	/** @return array{}|array{phone: string, secret: string, until: int} */
	private function waiting(string $user): array {
		$waiting = $this->userConfig->getValueArray($user, Application::APP_ID, 'waiting', [], true);

		return ($waiting['until'] ?? 0) > $this->time->getTime() ? $waiting : [];
	}
}
