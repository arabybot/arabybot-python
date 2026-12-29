<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/core/triggers/interface_99_modArabyBotWhatsApp_ArabyBotWhatsAppTriggers.class.php
 * \ingroup arabybotwhatsapp
 * \brief   Puts a message in the queue when an invoice, a quote, an order or a shipment is validated
 */

require_once DOL_DOCUMENT_ROOT.'/core/triggers/dolibarrtriggers.class.php';

/**
 * Nothing is sent here: the document's PDF does not exist yet, and WhatsApp must not hold up the database.
 */
class InterfaceArabyBotWhatsAppTriggers extends DolibarrTriggers
{
	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
		$this->name = preg_replace('/^Interface/i', '', get_class($this));
		$this->family = 'interface';
		$this->description = 'ArabyBot WhatsApp';
		$this->version = '1.0.0';
		$this->picto = 'arabybotwhatsapp@arabybotwhatsapp';
	}

	/**
	 * @param	string		$action	Event code
	 * @param	Object		$object	What it is about
	 * @param	User		$user	Who did it
	 * @param	Translate	$langs	Language
	 * @param	Conf		$conf	Settings
	 * @return	int					0: a message that cannot be queued never stops an invoice
	 */
	public function runTrigger($action, $object, User $user, Translate $langs, Conf $conf)
	{
		if (!isModEnabled('arabybotwhatsapp')) {
			return 0;
		}
		dol_include_once('/arabybotwhatsapp/class/arabybotmessage.class.php');
		if (!isset(ArabyBotEvents::TRIGGERS[$action]) || empty($object->id)) {
			return 0;
		}
		$message = new ArabyBotMessage($this->db);
		$id = $message->add(ArabyBotEvents::TRIGGERS[$action], (int) $object->id);
		if ($id > 0) {
			ArabyBotMessage::$fresh[] = $id;
		} elseif ($id < 0) {
			dol_syslog('arabybotwhatsapp: '.$message->error, LOG_ERR);
		}
		return 0;
	}
}
