<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/class/actions_arabicdocs.class.php
 * \ingroup arabicdocs
 * \brief   Puts Arabic item names and notes in their right order in every other template too
 */

dol_include_once('/arabicdocs/class/arabiclayout.trait.php');

/**
 * Hooks of the pdfgeneration context.
 */
class ActionsArabicDocs
{
	/** @var string */
	public $error = '';
	/** @var string[] */
	public $errors = array();
	/** @var array<string,mixed> */
	public $results = array();
	/** @var string|null */
	public $resprints;
	/** @var DoliDB */
	public $db;
	/** @var array<int,string|null> Notes to give back once the file is written */
	private $notes = array();

	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
	}

	// phpcs:disable PEAR.NamingConventions.ValidFunctionName.ScopeNotCamelCaps
	/**
	 * An item's name and description. The stock function hands HTML to TCPDF in left-to-right mode, and Arabic words
	 * come out in reversed order.
	 *
	 * @param	array<string,mixed>	$parameters	What the stock function was called with
	 * @param	CommonObject		$object		The document
	 * @return	int								1 when the text was written here
	 */
	public function pdf_writelinedesc($parameters, &$object)
	{
		// phpcs:enable
		$pdf = $parameters['pdf'];
		if ($pdf instanceof ArabicPage || !method_exists($pdf, 'setRTL')) {
			return 0;
		}
		$text = pdf_getlinedesc($object, $parameters['i'], $parameters['outputlangs'], $parameters['hideref'], $parameters['hidedesc'], $parameters['issupplierline']);
		if (!ArabicPage::isArabic($text) || stripos($text, '<img') !== false) {
			return 0;
		}
		$pdf->setRTL(true, false);
		$pdf->writeHTMLCell($parameters['w'], $parameters['h'], $pdf->getPageWidth() - $parameters['posx'] - $parameters['w'], $parameters['posy'], $parameters['outputlangs']->convToOutputCharset($text), 0, 1, false, true, 'R', true);
		$pdf->setRTL(false, false);
		$this->resprints = $text;
		return 1;
	}

	/**
	 * The public note, before the file is written.
	 *
	 * @param	array<string,mixed>	$parameters	With the document in it
	 * @return	int
	 */
	public function beforePDFCreation($parameters)
	{
		$object = $parameters['object'] ?? null;
		if (is_object($object) && isset($object->note_public)) {
			$note = ArabicDocsNote::arabicNote($object->note_public);
			if ($note !== $object->note_public) {
				$this->notes[spl_object_id($object)] = $object->note_public;
				$object->note_public = $note;
			}
		}
		return 0;
	}

	/**
	 * The public note, given back.
	 *
	 * @param	array<string,mixed>	$parameters	With the document in it
	 * @return	int
	 */
	public function afterPDFCreation($parameters)
	{
		$object = $parameters['object'] ?? null;
		if (is_object($object) && array_key_exists(spl_object_id($object), $this->notes)) {
			$object->note_public = $this->notes[spl_object_id($object)];
			unset($this->notes[spl_object_id($object)]);
		}
		return 0;
	}
}

/**
 * The trait's way with notes, for the hooks above.
 */
class ArabicDocsNote
{
	use ArabicLayout;
}
