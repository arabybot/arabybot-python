<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Settings;

use OCA\NotificationsWhatsApp\AppInfo\Application;
use OCA\NotificationsWhatsApp\Service\ArabyBot;
use OCA\NotificationsWhatsApp\Service\People;
use OCP\Accounts\IAccountManager;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IUserSession;
use OCP\Settings\ISettings;
use OCP\Util;

class Personal implements ISettings {
	public function __construct(
		private readonly ArabyBot $arabyBot,
		private readonly People $people,
		private readonly IUserSession $session,
		private readonly IAccountManager $accounts,
	) {
	}

	#[\Override]
	public function getForm(): TemplateResponse {
		$user = $this->session->getUser();

		if ($user === null || !$this->people->mayUse($user->getUID())) {
			return new TemplateResponse(Application::APP_ID, 'nothing', [], TemplateResponse::RENDER_AS_BLANK);
		}

		Util::addScript(Application::APP_ID, 'settings');
		Util::addStyle(Application::APP_ID, 'settings');
		$id = $user->getUID();

		return new TemplateResponse(Application::APP_ID, 'personal', [
			'ready' => $this->arabyBot->key() !== '',
			'phone' => $this->people->phone($id),
			'waiting' => $this->people->waitingPhone($id),
			'suggested' => $this->accounts->getAccount($user)->getProperty(IAccountManager::PROPERTY_PHONE)->getValue(),
			'sources' => $this->people->sources(),
			'off' => $this->people->off($id),
			'messagesADay' => $this->people->messagesADay(),
		], TemplateResponse::RENDER_AS_BLANK);
	}

	#[\Override]
	public function getSection(): string {
		return 'notifications';
	}

	#[\Override]
	public function getPriority(): int {
		return 50;
	}
}
