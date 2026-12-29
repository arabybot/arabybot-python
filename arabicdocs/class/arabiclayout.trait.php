<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/class/arabiclayout.trait.php
 * \ingroup arabicdocs
 * \brief   Draws a stock template through the mirror and adds what an Arabic document has
 */

dol_include_once('/arabicdocs/class/arabicpage.class.php');
dol_include_once('/arabicdocs/class/arabicwords.class.php');

/**
 * Used by the module's templates. Each step the stock template takes is the stock step, drawn through ArabicPage.
 */
trait ArabicLayout
{
	/** @var bool Whether this document is in a right-to-left language: any other one is left to the stock template */
	private $arabicOn = false;

	/**
	 * Draw the whole document.
	 *
	 * @param	CommonObject	$object			The invoice, order or proposal
	 * @param	Translate		$outputlangs	The document's language
	 * @param	callable		$draw			The stock template's own work
	 * @return	int
	 */
	private function arabicDocument($object, $outputlangs, $draw)
	{
		$this->arabicOn = is_object($outputlangs) && $outputlangs->trans('DIRECTION') === 'rtl';
		if (!$this->arabicOn) {
			return $draw();
		}
		$note = $object->note_public;
		$words = $outputlangs->tab_translate;
		$code = $this->arabicCurrency($object);
		if (ArabicWords::currency($code) !== '' && strpos($outputlangs->defaultlang, 'ar') === 0) {
			$outputlangs->tab_translate['Currency'.$code] = ArabicWords::currency($code);
		}
		// The stock templates move a few texts by themselves for these languages: the mirror already does
		$outputlangs->tab_translate['DIRECTION'] = 'ltr';
		$object->note_public = self::arabicNote($note);
		try {
			return $draw();
		} finally {
			$object->note_public = $note;
			foreach (array('Currency'.$code, 'DIRECTION') as $key) {
				if (isset($words[$key])) {
					$outputlangs->tab_translate[$key] = $words[$key];
				} else {
					unset($outputlangs->tab_translate[$key]);
				}
			}
			$this->arabicOn = false;
		}
	}

	/**
	 * A note that TCPDF would otherwise write word by word from the left.
	 *
	 * @param	string|null	$note	The note
	 * @return	string|null
	 */
	public static function arabicNote($note)
	{
		if (!ArabicPage::isArabic($note) || strpos((string) $note, 'dir="rtl"') !== false) {
			return $note;
		}
		return '<div dir="rtl" style="text-align:right">'.dol_htmlentitiesbr($note).'</div>';
	}

	/**
	 * Take one of the stock template's steps in the mirror.
	 *
	 * @param	TCPDF|ArabicPage	$pdf	The document, or the mirror already in front of it
	 * @param	callable			$step	The stock step
	 * @return	mixed
	 */
	private function mirrored(&$pdf, $step)
	{
		if (!$this->arabicOn || $pdf instanceof ArabicPage) {
			return $step($pdf);
		}
		$page = new ArabicPage($pdf);
		$answer = $step($page);
		$pdf = $page->page();
		return $answer;
	}

	/**
	 * @param	CommonObject	$object		The invoice, order or proposal
	 * @return	string						Its currency
	 */
	private function arabicCurrency($object)
	{
		global $conf;

		return (isModEnabled('multicurrency') && !empty($object->multicurrency_code)) ? $object->multicurrency_code : $conf->currency;
	}

	/**
	 * The total in words, under the totals.
	 *
	 * @param	TCPDF|ArabicPage	$pdf			The document
	 * @param	CommonObject		$object			The invoice, order or proposal
	 * @param	float				$posy			Where the totals end
	 * @param	Translate			$outputlangs	The document's language
	 * @return	float								Where the line ends
	 */
	private function arabicTotalInWords($pdf, $object, $posy, $outputlangs)
	{
		global $conf;

		if (!$this->arabicOn || strpos($outputlangs->defaultlang, 'ar') !== 0 || getDolGlobalString('ARABICDOCS_NO_WORDS')) {
			return $posy;
		}
		$code = $this->arabicCurrency($object);
		$words = ArabicWords::amount($code === $conf->currency ? $object->total_ttc : $object->multicurrency_total_ttc, $code);
		$left = 120;	// where the stock templates start their totals
		if ($words === '' || $posy > $this->page_hauteur - $this->marge_basse - 25) {
			return $posy;
		}
		$size = pdf_getPDFFontSize($outputlangs);
		$pdf->SetTextColor(0, 0, 0);
		$pdf->SetFont('', 'B', $size - 1);
		$pdf->SetXY($left, $posy + 2);
		$pdf->MultiCell($this->page_largeur - $this->marge_droite - $left, 4, $words, 0, 'L');
		$pdf->SetFont('', '', $size - 1);
		return $pdf->GetY();
	}

	/**
	 * Headings in Arabic are longer than the ones the widths were chosen for.
	 *
	 * @param	Translate	$outputlangs	The document's language
	 * @return	void
	 */
	private function arabicColumns($outputlangs)
	{
		if (!$this->arabicOn) {
			return;
		}
		foreach ($this->cols as $key => $column) {
			if ($key === 'desc' || empty($column['width'])) {
				continue;
			}
			$title = $column['title']['label'] ?? $outputlangs->transnoentities($column['title']['textkey'] ?? '');
			$longest = 0;
			foreach (preg_split('/\s+/u', trim((string) $title)) as $word) {
				$longest = max($longest, dol_strlen($word));
			}
			$this->cols[$key]['width'] = max((float) $column['width'], min(30.0, $longest * 1.9 + 3));
		}
	}
}
