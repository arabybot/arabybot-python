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
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Settings\ISettings;
use OCP\Util;

class Admin implements ISettings {
	public function __construct(
		private readonly ArabyBot $arabyBot,
		private readonly People $people,
	) {
	}

	#[\Override]
	public function getForm(): TemplateResponse {
		Util::addScript(Application::APP_ID, 'settings');
		Util::addStyle(Application::APP_ID, 'settings');

		return new TemplateResponse(Application::APP_ID, 'admin', [
			'hasKey' => $this->arabyBot->key() !== '',
			'from' => $this->arabyBot->from(),
			'template' => $this->arabyBot->template(),
			'language' => $this->arabyBot->language(),
			'groups' => implode(', ', $this->people->allowedGroups()),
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
