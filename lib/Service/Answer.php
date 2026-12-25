<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Service;

/**
 * What came of a request to ArabyBot.
 */
class Answer {
	public function __construct(
		public readonly bool $sent,
		public readonly string $problem = '',
		public readonly bool $tryAgain = false,
	) {
	}
}
