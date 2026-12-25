<?php

declare(strict_types=1);

/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

namespace OCA\NotificationsWhatsApp\Service;

use OCP\AppFramework\Services\IAppConfig;
use OCP\Http\Client\IClientService;
use OCP\IL10N;

/**
 * Sends a WhatsApp template through ArabyBot's public send API, and checks that the key and the template are ready.
 */
class ArabyBot {
	public const API = 'https://app.arabybot.com/api/v1';
	public const TEMPLATE = 'nextcloud_notification';

	/** WhatsApp refuses a message of more than 1,024 letters, the template's own words included. */
	public const TITLE_LENGTH = 200;
	public const DETAILS_LENGTH = 400;
	public const LINK_LENGTH = 300;

	private const TIMEOUT = 20;

	public function __construct(
		private readonly IAppConfig $config,
		private readonly IClientService $clients,
		private readonly IL10N $l,
	) {
	}

	public function send(string $phone, string $title, string $details, string $reference): Answer {
		if ($this->key() === '') {
			return new Answer(false, $this->l->t('The administrator has not connected WhatsApp yet.'));
		}

		$message = [
			'to' => $phone,
			'template' => $this->template(),
			'language' => $this->language(),
			'variables' => [
				self::line($title, self::TITLE_LENGTH) ?: '-',
				self::line($details, self::DETAILS_LENGTH + 1 + self::LINK_LENGTH) ?: '-',
			],
			'reference' => $reference,
		];

		if ($this->from() !== '') {
			$message['from'] = $this->from();
		}

		[$status, $body] = $this->call('POST', '/messages/template', $message);

		return match (true) {
			// 202: WhatsApp did not say whether it took the message, so it must not be sent again.
			$status === 200, $status === 202 => new Answer(true),
			default => new Answer(false, $this->problem($status, $body), in_array($status, [0, 429, 500, 502, 503, 504], true)),
		};
	}

	/** An empty text when the key works and the template is approved, otherwise what is missing. */
	public function check(): string {
		if ($this->key() === '') {
			return $this->l->t('Write the send key first.');
		}

		[$status, $body] = $this->call('GET', '/templates' . ($this->from() === '' ? '' : '?from=' . $this->from()));

		if ($status !== 200) {
			return $this->problem($status, $body);
		}

		foreach (is_array($body['templates'] ?? null) ? $body['templates'] : [] as $template) {
			if (($template['name'] ?? '') === $this->template() && ($template['language'] ?? '') === $this->language()) {
				return ($template['status'] ?? '') === 'APPROVED'
					? ''
					: $this->l->t('Meta has not approved the template "%1$s" (%2$s) yet.', [$this->template(), $this->language()]);
			}
		}

		return $this->l->t('The key works, but there is no template "%1$s" in the language "%2$s".', [$this->template(), $this->language()]);
	}

	/** A template's variable takes one line, without runs of spaces. */
	public static function line(string $text, int $most): string {
		$text = trim((string)preg_replace('/\s+/u', ' ', $text));

		return mb_strlen($text) > $most ? rtrim(mb_substr($text, 0, $most - 1)) . '…' : $text;
	}

	/** The digits WhatsApp wants, country code first, or an empty text when this is not a phone number. */
	public static function phone(string $text): string {
		$digits = (string)preg_replace('/^00/', '', (string)preg_replace('/\D+/', '', $text));

		return preg_match('/^[1-9]\d{7,14}$/', $digits) === 1 ? $digits : '';
	}

	public function key(): string {
		return $this->config->getAppValueString('key', '', true);
	}

	public function from(): string {
		return $this->config->getAppValueString('from', '', true);
	}

	public function template(): string {
		return $this->config->getAppValueString('template', '', true) ?: self::TEMPLATE;
	}

	public function language(): string {
		return $this->config->getAppValueString('language', '', true) ?: 'en';
	}

	/** @return array{int, array} the status, 0 when nothing answered, and the body */
	private function call(string $method, string $path, ?array $message = null): array {
		$options = [
			'headers' => ['Authorization' => 'Bearer ' . $this->key(), 'Accept' => 'application/json'],
			'timeout' => self::TIMEOUT,
			'http_errors' => false,
			// The key goes to this address only, never on to another one.
			'allow_redirects' => false,
		];

		if ($message !== null) {
			$options['headers']['Content-Type'] = 'application/json';
			$options['body'] = json_encode($message, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
		}

		try {
			// Another address is only for tests.
			$answer = $this->clients->newClient()->request($method, ($this->config->getAppValueString('api', '', true) ?: self::API) . $path, $options);
		} catch (\Exception) {
			return [0, []];
		}

		$body = json_decode((string)$answer->getBody(), true);

		return [$answer->getStatusCode(), is_array($body) ? $body : []];
	}

	private function problem(int $status, array $body): string {
		if ($status === 0) {
			return $this->l->t('ArabyBot could not be reached.');
		}

		if ($status === 401 || $status === 403) {
			return $this->l->t('ArabyBot refused the key. Is it whole, and still turned on?');
		}

		$error = $body['error'] ?? '';
		$reason = is_array($error) ? ($error['message'] ?? $error['code'] ?? '') : $error;

		return $this->l->t('ArabyBot answered %1$s: %2$s', [$status, self::line(is_string($reason) ? $reason : '', 300) ?: '-']);
	}
}
