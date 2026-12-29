<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/class/arabybotapi.class.php
 * \ingroup arabybotwhatsapp
 * \brief   ArabyBot's WhatsApp send API: https://arabybot.com/developers
 */

/**
 * Why ArabyBot did not take a request, and so what to do with the message.
 */
class ArabyBotApiException extends Exception
{
	/** No answer or too many requests: try again later. */
	const LATER = 'later';
	/** The key, the plan or the number: every message would be refused the same way until it is put right. */
	const ACCOUNT = 'account';
	/** The message may have arrived: sending it again could deliver it twice. */
	const UNCERTAIN = 'uncertain';
	/** This message is refused for good. */
	const REFUSED = 'refused';

	/** @var string One of the four above */
	public $kind;
	/** @var string ArabyBot's own code for the problem */
	public $reason;

	/**
	 * @param	string	$kind		One of the constants
	 * @param	string	$reason		ArabyBot's code
	 * @param	string	$message	What to show
	 */
	public function __construct($kind, $reason, $message)
	{
		$this->kind = $kind;
		$this->reason = $reason;
		parent::__construct($message);
	}
}

/**
 * The three calls this module makes.
 */
class ArabyBotApi
{
	const BASE = 'https://app.arabybot.com/api/v1';

	/** @var string */
	private $key;
	/** @var string */
	private $from;
	/** @var callable|null	For tests: function ($method, $path, $body, $key) that returns array(status, text) */
	public static $transport;

	/**
	 * @param	string	$key	The send key, abk_...
	 * @param	string	$from	The number to send from, when the account has several
	 */
	public function __construct($key, $from = '')
	{
		$this->key = trim((string) $key);
		$this->from = (string) preg_replace('/\D+/', '', (string) $from);
	}

	/**
	 * The key's name and its numbers.
	 *
	 * @return	array<string,mixed>
	 */
	public function me()
	{
		return $this->call('GET', '/me');
	}

	/**
	 * Every template of the number, by "name|language", with what the module needs to know about it. Templates that need
	 * a picture, a place or the end of a button's link are left out: the module cannot fill those.
	 *
	 * @return	array<string,array{name:string,language:string,status:string,body:string,names:array<int,string>|null,count:int,file:bool}>
	 */
	public function templates()
	{
		$answer = $this->call('GET', '/templates'.($this->from !== '' ? '?from='.$this->from : ''));
		$list = array();
		foreach ((array) ($answer['templates'] ?? array()) as $t) {
			$example = (array) ($t['example'] ?? array());
			$variables = (array) ($example['variables'] ?? array());
			$file = is_array($example['header'] ?? null) && !empty($example['header']['filename']);
			$known = array('to', 'template', 'language', 'variables');
			if ($file) {
				$known[] = 'header';
			}
			if (array_diff(array_keys($example), $known) || !in_array($t['status'] ?? '', array('APPROVED', 'PENDING'), true) || strtoupper((string) ($t['category'] ?? '')) === 'AUTHENTICATION') {
				continue;
			}
			$named = array_keys($variables) !== range(0, count($variables) - 1) && $variables;
			$list[$t['name'].'|'.$t['language']] = array(
				'name' => (string) $t['name'], 'language' => (string) $t['language'], 'status' => (string) $t['status'], 'body' => (string) ($t['body'] ?? ''),
				'names' => $named ? array_map('strval', array_keys($variables)) : null, 'count' => count($variables), 'file' => $file,
			);
		}
		ksort($list);
		return $list;
	}

	/**
	 * Send a template.
	 *
	 * @param	string					$to			Digits only, with the country code
	 * @param	string					$template	Its name
	 * @param	string					$language	Its language
	 * @param	array<int|string,string>	$variables	Values in their order, or by name
	 * @param	string					$reference	Sent twice, the first message comes back and no second one goes out
	 * @param	array{link:string,filename:string}|null	$file	The document of the template's header
	 * @return	array<string,mixed>
	 */
	public function send($to, $template, $language, $variables, $reference, $file = null)
	{
		$body = array('to' => $to, 'template' => $template, 'language' => $language, 'variables' => $variables, 'reference' => $reference);
		if ($file) {
			$body['header'] = $file;
		}
		if ($this->from !== '') {
			$body['from'] = $this->from;
		}
		return $this->call('POST', '/messages/template', $body);
	}

	/**
	 * @param	string					$method		GET or POST
	 * @param	string					$path		After the base address
	 * @param	array<string,mixed>|null	$body		For POST
	 * @return	array<string,mixed>
	 * @throws	ArabyBotApiException
	 */
	private function call($method, $path, $body = null)
	{
		if ($this->key === '') {
			throw new ArabyBotApiException(ArabyBotApiException::ACCOUNT, 'NO_KEY', 'No send key.');
		}
		list($status, $raw) = self::$transport ? call_user_func(self::$transport, $method, $path, $body, $this->key) : $this->http($method, $path, $body);
		$answer = json_decode($raw, true);
		$say = function ($else) use ($answer) {
			return is_array($answer) && !empty($answer['message_en']) ? (string) $answer['message_en'] : $else;
		};
		if ($status === 0 || $status === 429 || $status >= 500 || !is_array($answer)) {
			throw new ArabyBotApiException(ArabyBotApiException::LATER, $status === 429 ? 'TOO_MANY' : 'NO_ANSWER', $say('ArabyBot did not answer ('.($status ? 'HTTP '.$status : 'no connection').').'));
		}
		if ($status === 202) {
			throw new ArabyBotApiException(ArabyBotApiException::UNCERTAIN, 'UNCERTAIN', $say('WhatsApp stopped answering: the message may have arrived.'));
		}
		if ($status >= 400 || empty($answer['success'])) {
			$code = (string) ($answer['error_code'] ?? 'HTTP_'.$status);
			$kind = ArabyBotApiException::REFUSED;
			if (in_array($status, array(401, 402), true) || in_array($code, array('API_OFF', 'NOT_IN_PLAN', 'NO_NUMBER', 'NUMBER_NOT_ALLOWED'), true)) {
				$kind = ArabyBotApiException::ACCOUNT;
			} elseif ($code === 'TEMPLATE_NOT_APPROVED' && ($answer['template_status'] ?? '') === 'PENDING') {
				$kind = ArabyBotApiException::LATER;
			}
			throw new ArabyBotApiException($kind, $code, $say('ArabyBot refused the request ('.$code.').'));
		}
		return $answer;
	}

	/**
	 * Through Dolibarr's own function, so its proxy and its rules about addresses are kept.
	 *
	 * @param	string					$method		GET or POST
	 * @param	string					$path		After the base address
	 * @param	array<string,mixed>|null	$body		For POST
	 * @return	array{0:int,1:string}	The status, 0 when there was no connection, and the text
	 */
	private function http($method, $path, $body)
	{
		require_once DOL_DOCUMENT_ROOT.'/core/lib/geturl.lib.php';

		$headers = array('Authorization: Bearer '.$this->key, 'Accept: application/json');
		if ($body !== null) {
			$headers[] = 'Content-Type: application/json';
		}
		$text = $body === null ? '' : (string) json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
		$answer = getURLContent(getDolGlobalString('ARABYBOTWHATSAPP_API_URL', self::BASE).$path, $method === 'POST' ? 'POSTALREADYFORMATED' : 'GET', $text, 0, $headers, array('https'), 0, -1, 5, 20);
		return array(empty($answer['curl_error_no']) ? (int) $answer['http_code'] : 0, (string) ($answer['content'] ?? ''));
	}
}
