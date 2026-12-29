<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \defgroup arabicdocs Module Arabic documents
 * \brief    Right-to-left invoices, orders and proposals with the total in Arabic words
 * \file     arabicdocs/core/modules/modArabicDocs.class.php
 * \ingroup  arabicdocs
 */

require_once DOL_DOCUMENT_ROOT.'/core/modules/DolibarrModules.class.php';

/**
 * Description and activation of the module.
 */
class modArabicDocs extends DolibarrModules
{
	/** The three templates: file name, kind of document, constant that holds the default one */
	const TEMPLATES = array(
		array('arabic', 'invoice', 'FACTURE_ADDON_PDF'),
		array('arabic_proposal', 'propal', 'PROPALE_ADDON_PDF'),
		array('arabic_order', 'order', 'COMMANDE_ADDON_PDF'),
	);

	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
		$this->numero = 794310;
		$this->rights_class = 'arabicdocs';
		$this->family = 'interface';
		$this->module_position = '90';
		$this->name = preg_replace('/^mod/i', '', get_class($this));
		$this->description = 'ArabicDocsDescription';
		$this->descriptionlong = 'ArabicDocsDescriptionLong';
		$this->editor_name = 'ArabyHost';
		$this->editor_url = 'https://arabyhost.com';
		$this->version = '1.0.0';
		$this->const_name = 'MAIN_MODULE_'.strtoupper($this->name);
		$this->picto = 'arabicdocs@arabicdocs';
		$this->module_parts = array('models' => 1, 'hooks' => array('pdfgeneration'));
		$this->dirs = array();
		$this->config_page_url = array('setup.php@arabicdocs');
		$this->hidden = false;
		$this->depends = array();
		$this->requiredby = array();
		$this->conflictwith = array();
		$this->langfiles = array('arabicdocs@arabicdocs');
		$this->phpmin = array(8, 0);
		$this->need_dolibarr_version = array(24, 0);
		$this->const = array();
		$this->rights = array();
		$this->menu = array();
	}

	/**
	 * Put the three templates among the ones the user can choose from.
	 *
	 * @param	string	$options	Options when enabling the module
	 * @return	int					1 when done, 0 or less when not
	 */
	public function init($options = '')
	{
		global $conf;

		$sql = array();
		foreach (self::TEMPLATES as $template) {
			$sql[] = 'DELETE FROM '.MAIN_DB_PREFIX."document_model WHERE nom = '".$this->db->escape($template[0])."' AND type = '".$this->db->escape($template[1])."' AND entity = ".((int) $conf->entity);
			$sql[] = 'INSERT INTO '.MAIN_DB_PREFIX."document_model (nom, type, entity) VALUES('".$this->db->escape($template[0])."', '".$this->db->escape($template[1])."', ".((int) $conf->entity).')';
		}
		return $this->_init($sql, $options);
	}

	/**
	 * Take them out again, and give the default back to the stock template where one of them had it.
	 *
	 * @param	string	$options	Options when disabling the module
	 * @return	int					1 when done, 0 or less when not
	 */
	public function remove($options = '')
	{
		global $conf;

		$stock = array('invoice' => 'sponge', 'propal' => 'cyan', 'order' => 'eratosthene');
		$sql = array();
		foreach (self::TEMPLATES as $template) {
			$sql[] = 'DELETE FROM '.MAIN_DB_PREFIX."document_model WHERE nom = '".$this->db->escape($template[0])."' AND type = '".$this->db->escape($template[1])."' AND entity = ".((int) $conf->entity);
			$sql[] = 'UPDATE '.MAIN_DB_PREFIX."const SET value = '".$this->db->escape($stock[$template[1]])."' WHERE name = '".$this->db->escape($template[2])."' AND value = '".$this->db->escape($template[0])."' AND entity = ".((int) $conf->entity);
		}
		return $this->_remove($sql, $options);
	}
}
