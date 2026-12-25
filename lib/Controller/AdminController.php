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
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\Services\IAppConfig;
use OCP\IGroupManager;
use OCP\IL10N;
use OCP\IRequest;

/**
 * The administrator's settings. Nothing here is open to other people.
 */
class AdminController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly IAppConfig $config,
		private readonly IGroupManager $groupManager,
		private readonly ArabyBot $arabyBot,
		private readonly People $people,
		private readonly IL10N $l,
		private readonly ?string $userId,
	) {
		parent::__construct($appName, $request);
	}

	#[FrontpageRoute(verb: 'PUT', url: '/settings')]
	public function save(string $key, string $from, string $template, string $language, string $groups, int $messagesADay): DataResponse {
		$names = array_values(array_unique(array_filter(array_map('trim', explode(',', $groups)))));
		$unknown = array_filter($names, fn (string $name): bool => !$this->groupManager->groupExists($name));
		$number = ArabyBot::phone($from);

		if ($unknown !== []) {
			return $this->answer(false, $this->l->t('There is no group called "%s".', [implode('", "', $unknown)]));
		}

		if (trim($from) !== '' && $number === '') {
			return $this->answer(false, $this->l->t('Write the sending number with its country code, such as +20 100 123 4567, or leave it empty.'));
		}

		if (trim($key) !== '') {
			$this->config->setAppValueString('key', trim($key), true, true);
		}

		$this->config->setAppValueString('from', $number, true);
		$this->config->setAppValueString('template', trim($template), true);
		$this->config->setAppValueString('language', trim($language), true);
		$this->config->setAppValueArray('groups', $names, true);
		$this->config->setAppValueInt('messages_a_day', max(1, min(1000, $messagesADay)), true);

		$problem = $this->arabyBot->check();

		return $this->answer($problem === '', $problem === ''
			? $this->l->t('Saved. The key works and the template is approved.')
			: $this->l->t('Saved, but messages cannot go out yet: %s', [$problem]));
	}

	#[FrontpageRoute(verb: 'POST', url: '/settings/test')]
	public function test(): DataResponse {
		$phone = $this->people->phone((string)$this->userId);

		if ($phone === '') {
			return $this->answer(false, $this->l->t('Confirm your own number first, in your personal notification settings.'));
		}

		$answer = $this->arabyBot->send($phone, $this->l->t('It works'), $this->l->t('Notifications can now reach this number.'), 'nc-test-' . bin2hex(random_bytes(8)));

		return $this->answer($answer->sent, $answer->sent ? $this->l->t('Sent. Look at your phone.') : $answer->problem);
	}

	private function answer(bool $good, string $text): DataResponse {
		return new DataResponse(['good' => $good, 'text' => $text]);
	}
}
