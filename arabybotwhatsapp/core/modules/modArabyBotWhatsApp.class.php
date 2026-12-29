<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \defgroup arabybotwhatsapp Module ArabyBot WhatsApp
 * \brief    Invoices, quotes, orders, shipments and payment reminders on WhatsApp
 * \file     arabybotwhatsapp/core/modules/modArabyBotWhatsApp.class.php
 * \ingroup  arabybotwhatsapp
 */

require_once DOL_DOCUMENT_ROOT.'/core/modules/DolibarrModules.class.php';

/**
 * Description and activation of the module.
 */
class modArabyBotWhatsApp extends DolibarrModules
{
	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
		$this->numero = 794320;
		$this->rights_class = 'arabybotwhatsapp';
		$this->family = 'interface';
		$this->module_position = '90';
		$this->name = preg_replace('/^mod/i', '', get_class($this));
		$this->description = 'ArabyBotWhatsAppDescription';
		$this->descriptionlong = 'ArabyBotWhatsAppDescriptionLong';
		$this->editor_name = 'ArabyBot';
		$this->editor_url = 'https://arabybot.com/?lang=en';
		$this->version = '1.0.0';
		$this->const_name = 'MAIN_MODULE_'.strtoupper($this->name);
		$this->picto = 'arabybotwhatsapp@arabybotwhatsapp';
		$this->module_parts = array('triggers' => 1, 'hooks' => array('main', 'invoicecard', 'propalcard', 'ordercard', 'expeditioncard'));
		$this->dirs = array();
		$this->config_page_url = array('setup.php@arabybotwhatsapp');
		$this->hidden = false;
		$this->depends = array('modSociete');
		$this->requiredby = array();
		$this->conflictwith = array();
		$this->langfiles = array('arabybotwhatsapp@arabybotwhatsapp');
		$this->phpmin = array(7, 4);
		$this->need_dolibarr_version = array(18, 0);
		$this->const = array();
		$this->menu = array();
		$this->cronjobs = array(
			array(
				'label' => 'ArabyBotJob', 'jobtype' => 'method', 'class' => '/arabybotwhatsapp/class/arabybotmessage.class.php', 'objectname' => 'ArabyBotMessage', 'method' => 'doScheduledJob',
				'parameters' => '', 'comment' => 'ArabyBotJobHelp', 'frequency' => 5, 'unitfrequency' => 60, 'priority' => 50, 'status' => 1, 'test' => 'isModEnabled("arabybotwhatsapp")',
			),
		);
		$this->rights = array(array(79432001, 'ArabyBotRightSend', 0, 0, 'send'));
	}

	/**
	 * @param	string	$options	Options when enabling the module
	 * @return	int					1 when done, 0 or less when not
	 */
	public function init($options = '')
	{
		if ($this->_load_tables('/arabybotwhatsapp/sql/') < 0) {
			return -1;
		}
		return $this->_init(array(), $options);
	}

	/**
	 * The settings and the log stay, for the day the module is turned on again.
	 *
	 * @param	string	$options	Options when disabling the module
	 * @return	int					1 when done, 0 or less when not
	 */
	public function remove($options = '')
	{
		return $this->_remove(array(), $options);
	}
}
