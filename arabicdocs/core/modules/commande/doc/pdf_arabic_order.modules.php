<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/core/modules/commande/doc/pdf_arabic_order.modules.php
 * \ingroup arabicdocs
 * \brief   Customer order for Arabic readers: the stock "eratosthene" template from right to left, with the total in words
 */

require_once DOL_DOCUMENT_ROOT.'/core/modules/commande/doc/pdf_eratosthene.modules.php';
dol_include_once('/arabicdocs/class/arabiclayout.trait.php');

/**
 * Customer order, right to left.
 */
class pdf_arabic_order extends pdf_eratosthene
{
	use ArabicLayout;

	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		global $langs;

		parent::__construct($db);
		$langs->load('arabicdocs@arabicdocs');
		$this->name = 'arabic_order';
		$this->description = $langs->trans('ArabicDocsTemplate');
		$this->version = '1.0.0';
	}

	// phpcs:disable PEAR.NamingConventions.ValidFunctionName.ScopeNotCamelCaps
	/**
	 * Build the file.
	 *
	 * @param	CommonObject	$object				The document
	 * @param	Translate		$outputlangs		Its language
	 * @param	string			$srctemplatepath	Not used by PDF templates
	 * @param	int<0,1>		$hidedetails		Leave the lines' figures out
	 * @param	int<0,1>		$hidedesc			Leave the descriptions out
	 * @param	int<0,1>		$hideref			Leave the references out
	 * @return	int									1 when done, 0 or less when not
	 */
	public function write_file($object, $outputlangs, $srctemplatepath = '', $hidedetails = 0, $hidedesc = 0, $hideref = 0)
	{
		// phpcs:enable
		global $langs;

		$outputlangs = is_object($outputlangs) ? $outputlangs : $langs;
		$outputlangs->load('main');
		return $this->arabicDocument($object, $outputlangs, function () use ($object, $outputlangs, $srctemplatepath, $hidedetails, $hidedesc, $hideref) {
			return parent::write_file($object, $outputlangs, $srctemplatepath, $hidedetails, $hidedesc, $hideref);
		});
	}

	/** {@inheritDoc} */
	public function defineColumnField($object, $outputlangs, $hidedetails = 0, $hidedesc = 0, $hideref = 0)
	{
		parent::defineColumnField($object, $outputlangs, $hidedetails, $hidedesc, $hideref);
		$this->arabicColumns($outputlangs);
	}

	/** {@inheritDoc} */
	public function printColDescContent($pdf, &$curY, $colKey, $object, $i, $outputlangs, $hideref = 0, $hidedesc = 0, $issupplierline = 0)
	{
		return $this->mirrored($pdf, function (&$page) use (&$curY, $colKey, $object, $i, $outputlangs, $hideref, $hidedesc, $issupplierline) {
			return parent::printColDescContent($page, $curY, $colKey, $object, $i, $outputlangs, $hideref, $hidedesc, $issupplierline);
		});
	}

	/** {@inheritDoc} */
	public function printStdColumnContent($pdf, &$curY, $colKey, $columnText = '')
	{
		return $this->mirrored($pdf, function (&$page) use (&$curY, $colKey, $columnText) {
			return parent::printStdColumnContent($page, $curY, $colKey, $columnText);
		});
	}

	/** {@inheritDoc} */
	public function pdfTabTitles(&$pdf, $tab_top, $tab_height, $outputlangs, $hidetop = 0)
	{
		return $this->mirrored($pdf, function (&$page) use ($tab_top, $tab_height, $outputlangs, $hidetop) {
			return parent::pdfTabTitles($page, $tab_top, $tab_height, $outputlangs, $hidetop);
		});
	}

	/** {@inheritDoc} */
	protected function drawInfoTable(&$pdf, $object, $posy, $outputlangs)
	{
		return $this->mirrored($pdf, function (&$page) use ($object, $posy, $outputlangs) {
			return parent::drawInfoTable($page, $object, $posy, $outputlangs);
		});
	}

	/** {@inheritDoc} */
	protected function drawTotalTable(&$pdf, $object, $deja_regle, $posy, $outputlangs, $outputlangsbis = null)
	{
		return $this->mirrored($pdf, function (&$page) use ($object, $deja_regle, $posy, $outputlangs, $outputlangsbis) {
			$end = parent::drawTotalTable($page, $object, $deja_regle, $posy, $outputlangs, $outputlangsbis);
			return $this->arabicTotalInWords($page, $object, $end, $outputlangs);
		});
	}

	/** {@inheritDoc} */
	protected function drawPaymentsTable(&$pdf, $object, $posy, $outputlangs)
	{
		return $this->mirrored($pdf, function (&$page) use ($object, $posy, $outputlangs) {
			return parent::drawPaymentsTable($page, $object, $posy, $outputlangs);
		});
	}

	// phpcs:disable PEAR.NamingConventions.ValidFunctionName.PublicUnderscore
	/** {@inheritDoc} */
	protected function _tableau(&$pdf, $tab_top, $tab_height, $nexY, $outputlangs, $hidetop = 0, $hidebottom = 0, $currency = '', $outputlangsbis = null)
	{
		$this->mirrored($pdf, function (&$page) use ($tab_top, $tab_height, $nexY, $outputlangs, $hidetop, $hidebottom, $currency, $outputlangsbis) {
			parent::_tableau($page, $tab_top, $tab_height, $nexY, $outputlangs, $hidetop, $hidebottom, $currency, $outputlangsbis);
		});
	}

	/** {@inheritDoc} */
	protected function _pagehead(&$pdf, $object, $showaddress, $outputlangs, $outputlangsbis = null, $titlekey = "PdfOrderTitle")
	{
		return $this->mirrored($pdf, function (&$page) use ($object, $showaddress, $outputlangs, $outputlangsbis, $titlekey) {
			return parent::_pagehead($page, $object, $showaddress, $outputlangs, $outputlangsbis, $titlekey);
		});
	}
}
