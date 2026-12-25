<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Controller;

use OCA\NotificationsWhatsApp\Service\ArabyBot;
use OCA\NotificationsWhatsApp\Service\People;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\UserRateLimit;
use OCP\AppFramework\Http\DataResponse;
use OCP\IL10N;
use OCP\IRequest;
use OCP\IURLGenerator;

/**
 * What each person decides for themselves.
 */
class PersonController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly ArabyBot $arabyBot,
		private readonly People $people,
		private readonly IURLGenerator $urls,
		private readonly IL10N $l,
		private readonly ?string $userId,
	) {
		parent::__construct($appName, $request);
	}

	/** Sends a link to the number. Nothing else goes there until the link is opened and confirmed. */
	#[NoAdminRequired]
	#[UserRateLimit(limit: 5, period: 3600)]
	#[FrontpageRoute(verb: 'POST', url: '/number')]
	public function setNumber(string $phone): DataResponse {
		$user = (string)$this->userId;
		$number = ArabyBot::phone($phone);

		if ($number === '') {
			return $this->answer(false, $this->l->t('Write the number with its country code, such as +20 100 123 4567.'));
		}

		if (!$this->people->mayUse($user)) {
			return $this->answer(false, $this->l->t('Your administrator has not opened WhatsApp notifications to you.'));
		}

		$secret = $this->people->askToConfirm($user, $number);
		$link = $this->urls->linkToRouteAbsolute('notifications_whatsapp.confirm.show', ['user' => $user, 'secret' => $secret]);
		$answer = $this->arabyBot->send($number, $this->l->t('Confirm this number'), $this->l->t('Open the link to get your notifications here:') . ' ' . $link, 'nc-confirm-' . bin2hex(random_bytes(8)));

		if (!$answer->sent) {
			return $this->answer(false, $answer->problem);
		}

		return $this->answer(true, $this->l->t('A message is on its way to +%s. Open its link on your phone within a day, then reload this page.', [$number]));
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'DELETE', url: '/number')]
	public function forgetNumber(): DataResponse {
		$this->people->forget((string)$this->userId);

		return $this->answer(true, $this->l->t('Your number is deleted. Nothing more goes to WhatsApp.'));
	}

	/** @param string[] $on */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'PUT', url: '/sources')]
	public function setSources(array $on): DataResponse {
		$this->people->turnOn((string)$this->userId, $on);

		return $this->answer(true, $this->l->t('Saved.'));
	}

	private function answer(bool $good, string $text): DataResponse {
		return new DataResponse(['good' => $good, 'text' => $text]);
	}
}
