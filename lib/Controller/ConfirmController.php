<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Controller;

use OCA\NotificationsWhatsApp\Service\People;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\AnonRateLimit;
use OCP\AppFramework\Http\Attribute\BruteForceProtection;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IRequest;
use OCP\IUserManager;

/**
 * The page behind the link in the first message. It is opened on a phone where nobody is signed in, so the secret in the
 * link is what proves that the reader holds the number. A button confirms, because some apps open links on their own.
 */
class ConfirmController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly People $people,
		private readonly IUserManager $users,
	) {
		parent::__construct($appName, $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[AnonRateLimit(limit: 30, period: 3600)]
	#[BruteForceProtection(action: 'notifications_whatsapp_confirm')]
	#[FrontpageRoute(verb: 'GET', url: '/confirm/{user}/{secret}')]
	public function show(string $user, string $secret): TemplateResponse {
		return $this->page($user, $this->people->isWaitingFor($user, $secret) ? 'ask' : 'gone');
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[AnonRateLimit(limit: 30, period: 3600)]
	#[BruteForceProtection(action: 'notifications_whatsapp_confirm')]
	#[FrontpageRoute(verb: 'POST', url: '/confirm/{user}/{secret}')]
	public function confirm(string $user, string $secret): TemplateResponse {
		if (!$this->people->isWaitingFor($user, $secret)) {
			return $this->page($user, 'gone');
		}

		$this->people->confirm($user);

		return $this->page($user, 'done');
	}

	private function page(string $user, string $state): TemplateResponse {
		$response = new TemplateResponse($this->appName, 'confirm', [
			'state' => $state,
			'name' => $state === 'gone' ? '' : $this->users->getDisplayName($user) ?? $user,
		], TemplateResponse::RENDER_AS_GUEST);

		if ($state === 'gone') {
			$response->setStatus(404);
			$response->throttle();
		}

		return $response;
	}
}
