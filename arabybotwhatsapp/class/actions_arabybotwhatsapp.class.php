<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/class/actions_arabybotwhatsapp.class.php
 * \ingroup arabybotwhatsapp
 * \brief   The button on each card, and the messages of this page sent at its end
 */

/**
 * Hooks.
 */
class ActionsArabyBotWhatsApp
{
	/** @var DoliDB */
	public $db;
	/** @var string */
	public $error = '';
	/** @var string[] */
	public $errors = array();
	/** @var array<string,mixed> */
	public $results = array();
	/** @var string */
	public $resprints = '';

	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
	}

	/**
	 * The message this card's button sends.
	 *
	 * @param	array<string,mixed>	$parameters	From the hook
	 * @param	CommonObject|null	$object		The card's object
	 * @return	string							'' when there is no button here
	 */
	private function event($parameters, $object)
	{
		global $user;

		dol_include_once('/arabybotwhatsapp/class/arabybotmessage.class.php');
		// Dolibarr calls a module once a page, in the first of the page's contexts ("main:invoicecard:globalcard"): look at them all.
		$event = '';
		foreach (explode(':', (string) ($parameters['context'] ?? '')) as $context) {
			$event = ArabyBotEvents::BUTTONS[$context] ?? $event;
		}
		if ($event === '' || !is_object($object) || empty($object->id) || (int) $object->status < 1 || !$user->hasRight('arabybotwhatsapp', 'send') || getDolGlobalString('ARABYBOTWHATSAPP_API_KEY') === '') {
			return '';
		}
		return $object->element === 'facture' && (int) $object->type === 2 ? '' : $event;
	}

	/**
	 * @param	array<string,mixed>	$parameters		Context
	 * @param	CommonObject		$object			The card's object
	 * @param	string				$action			What was asked
	 * @param	HookManager			$hookmanager	Hooks
	 * @return	int									0: the card goes on
	 */
	public function doActions($parameters, &$object, &$action, $hookmanager)
	{
		global $langs;

		if ($action !== 'confirm_arabybotsend' || GETPOST('confirm', 'alpha') !== 'yes') {
			return 0;
		}
		$event = $this->event($parameters, $object);
		$action = '';
		if ($event === '' || GETPOST('token', 'alphanohtml') !== currentToken()) {
			return 0;
		}
		$langs->load('arabybotwhatsapp@arabybotwhatsapp');
		$message = new ArabyBotMessage($this->db);
		$id = $message->add($event, (int) $object->id, 'hand-'.dol_print_date(dol_now(), '%Y%m%d%H%M%S', 'gmt'), 1);
		if ($id <= 0) {
			setEventMessages($message->error ?: $langs->trans('ErrorSQL'), null, 'errors');
			return 0;
		}
		$sent = $message->run(array($id), 20);
		$found = $this->db->query("SELECT status, note FROM ".MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE rowid = ".((int) $id));
		$row = $found ? $this->db->fetch_object($found) : null;
		if ($sent) {
			setEventMessages($langs->trans('ArabyBotSent'), null);
		} else {
			setEventMessages($langs->trans('ArabyBotNotSent').' '.($row ? $row->note : ''), null, $row && $row->status === 'unknown' ? 'warnings' : 'errors');
		}
		return 0;
	}

	/**
	 * @param	array<string,mixed>	$parameters		Context
	 * @param	CommonObject		$object			The card's object
	 * @param	string				$action			What was asked
	 * @param	HookManager			$hookmanager	Hooks
	 * @return	int									0: the button is added to the others
	 */
	public function addMoreActionsButtons($parameters, &$object, &$action, $hookmanager)
	{
		global $langs;

		if ($this->event($parameters, $object) !== '') {
			$langs->load('arabybotwhatsapp@arabybotwhatsapp');
			print dolGetButtonAction('', $langs->trans('ArabyBotSendButton'), 'default', $_SERVER['PHP_SELF'].'?id='.((int) $object->id).'&action=arabybotsend&token='.newToken(), '', true);
		}
		return 0;
	}

	/**
	 * @param	array<string,mixed>	$parameters		Context
	 * @param	CommonObject		$object			The card's object
	 * @param	string				$action			What was asked
	 * @param	HookManager			$hookmanager	Hooks
	 * @return	int									1 when the question is ours
	 */
	public function formConfirm($parameters, &$object, &$action, $hookmanager)
	{
		global $langs, $form;

		$event = $action === 'arabybotsend' ? $this->event($parameters, $object) : '';
		if ($event === '') {
			return 0;
		}
		$langs->load('arabybotwhatsapp@arabybotwhatsapp');
		$v = new ArabyBotValues($this->db, $event, (int) $object->id, true);
		$question = $v->phone !== '' ? $langs->trans('ArabyBotSendQuestion', dol_escape_htmltag($object->ref), dol_escape_htmltag($v->values['customer'] ?? ''), '<span dir="ltr">+'.$v->phone.'</span>') : $langs->trans('ArabyBotNoPhone');
		$this->resprints = $form->formconfirm($_SERVER['PHP_SELF'].'?id='.((int) $object->id), $langs->trans('ArabyBotSendButton'), $question, 'confirm_arabybotsend', '', 'yes', 1);
		return 1;
	}

	/**
	 * The page has been written: the messages it caused go now, so they do not depend on the scheduled jobs. If WhatsApp
	 * does not answer they stay in the queue.
	 *
	 * @param	array<string,mixed>	$parameters		Context
	 * @param	CommonObject|null	$object			Nothing
	 * @param	string				$action			What was asked
	 * @param	HookManager			$hookmanager	Hooks
	 * @return	int									0
	 */
	public function printCommonFooter($parameters, &$object, &$action, $hookmanager)
	{
		if (class_exists('ArabyBotMessage', false) && ArabyBotMessage::$fresh) {
			$fresh = ArabyBotMessage::$fresh;
			ArabyBotMessage::$fresh = array();
			if (getDolGlobalString('ARABYBOTWHATSAPP_API_KEY') !== '') {
				$message = new ArabyBotMessage($this->db);
				$message->run($fresh, 10);
			}
		}
		return 0;
	}
}
