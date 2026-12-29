<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/class/arabybotvalues.class.php
 * \ingroup arabybotwhatsapp
 * \brief   Reads what a message says from Dolibarr at the moment it goes, so it is never out of date
 */

dol_include_once('/arabybotwhatsapp/class/arabybotevents.class.php');
dol_include_once('/arabybotwhatsapp/class/arabybotphone.class.php');

/**
 * One invoice, proposal, order or shipment, seen by a message about it.
 */
class ArabyBotValues
{
	/** @var DoliDB */
	private $db;
	/** @var CommonObject|null */
	public $object;
	/** @var Societe|null */
	public $customer;
	/** @var string	Why the message should not go any more, '' when it should */
	public $skip = '';
	/** @var string	Digits only */
	public $phone = '';
	/** @var array<string,string> */
	public $values = array();
	/** @var Translate */
	private $langs;

	/**
	 * @param	DoliDB	$db		Database handler
	 * @param	string	$event	One of ArabyBotEvents::ALL
	 * @param	int		$id		The object
	 * @param	bool	$byhand	A person asked for it: only what would be untrue stops it
	 */
	public function __construct($db, $event, $id, $byhand = false)
	{
		global $conf, $langs, $mysoc;

		$this->db = $db;
		$this->object = $this->load(ArabyBotEvents::ALL[$event]['about'], $id);
		if (!$this->object) {
			$this->skip = 'It is no longer in Dolibarr.';
			return;
		}
		$this->object->fetch_thirdparty();
		$this->customer = $this->object->thirdparty;
		if (!is_object($this->customer) || empty($this->customer->id)) {
			$this->skip = 'It has no customer.';
			return;
		}
		$this->langs = $langs;
		if (getDolGlobalInt('MAIN_MULTILANGS') && !empty($this->customer->default_lang)) {
			$this->langs = new Translate('', $conf);
			$this->langs->setDefaultLang($this->customer->default_lang);
		}
		$contact = $this->contact();
		$country = (string) ($this->customer->country_code ?: ($mysoc->country_code ?? ''));
		foreach (array($contact ? $contact->phone_mobile : '', $this->customer->phone_mobile ?? '', $contact ? $contact->phone_pro : '', $this->customer->phone) as $number) {
			$this->phone = $this->phone !== '' ? $this->phone : ArabyBotPhone::of($number, $contact && $contact->country_code ? $contact->country_code : $country);
		}
		$o = $this->object;
		$currency = !empty($o->multicurrency_code) ? $o->multicurrency_code : $conf->currency;
		$foreign = $currency !== $conf->currency;
		$this->values = array(
			'customer' => self::text($this->customer->name),
			'contact' => self::text($contact ? $contact->getFullName($this->langs) : $this->customer->name),
			'number' => self::text($o->ref),
			'total' => $this->money($foreign ? $o->multicurrency_total_ttc : ($o->total_ttc ?? 0), $currency),
			'rest' => '', 'due' => '', 'days' => '', 'payment_link' => '',
			'date' => $this->day($o->date ?? ($o->date_creation ?? '')),
			'customer_ref' => self::text($o->ref_client ?? ($o->ref_customer ?? '')),
			'carrier' => self::text($o->shipping_method ?? ''),
			'tracking' => self::text($o->tracking_number ?? ''),
			'tracking_link' => preg_match('/https?:[^"\'<> ]+/', (string) ($o->tracking_url ?? ''), $m) ? html_entity_decode($m[0]) : '',
			'company' => self::text($mysoc->name ?? ''),
		);
		if ($o->element === 'facture') {
			$this->invoice($event, $byhand, $foreign, $currency);
		} elseif ($o->element === 'propal') {
			$this->values['due'] = $this->day($o->fin_validite);
			$this->skip = (int) $o->status === 1 ? '' : 'The proposal is not open now.';
		} elseif ($o->element === 'commande') {
			$this->skip = (int) $o->status >= 1 ? '' : 'The order is not confirmed now.';
		} elseif (!in_array((int) $o->status, array(1, 2), true)) {
			$this->skip = 'The shipment is not confirmed now.';
		}
	}

	/**
	 * @param	string	$event		One of ArabyBotEvents::ALL
	 * @param	bool	$byhand		A person asked for it
	 * @param	bool	$foreign	The invoice is in another currency than the company's
	 * @param	string	$currency	Its currency
	 * @return	void
	 */
	private function invoice($event, $byhand, $foreign, $currency)
	{
		$o = $this->object;
		$rest = (float) $o->getRemainToPay($foreign ? 1 : 0);
		$this->values['rest'] = $this->money($rest, $currency);
		$this->values['due'] = $this->day($o->date_lim_reglement);
		$this->values['days'] = (string) abs(self::daysUntil($o->date_lim_reglement));
		if (isModEnabled('stripe') || isModEnabled('paypal') || isModEnabled('paybox')) {
			require_once DOL_DOCUMENT_ROOT.'/core/lib/payments.lib.php';
			$this->values['payment_link'] = getOnlinePaymentUrl(0, 'invoice', $o->ref);
		}
		$open = (int) $o->status === Facture::STATUS_VALIDATED;
		if ((int) $o->type === Facture::TYPE_CREDIT_NOTE) {
			$this->skip = 'It is a credit note.';
		} elseif ($event === 'invoice_paid') {
			$this->skip = (int) $o->status === Facture::STATUS_CLOSED && empty($o->close_code) ? '' : 'The invoice is not fully paid.';
		} elseif (!$open && !($byhand && (int) $o->status === Facture::STATUS_CLOSED)) {
			$this->skip = 'The invoice is not open now.';
		} elseif (!$byhand && $rest <= 0) {
			$this->skip = 'There is nothing left to pay.';
		} elseif (!$byhand && $event === 'invoice_reminder' && self::daysUntil($o->date_lim_reglement) < 0) {
			$this->skip = 'The due date has passed.';
		} elseif (!$byhand && $event === 'invoice_overdue' && self::daysUntil($o->date_lim_reglement) >= 0) {
			$this->skip = 'The due date was moved.';
		}
	}

	/**
	 * The PDF of the object, by Dolibarr's own link for sharing a file. It is made when it does not exist yet.
	 *
	 * @return	array{link:string,filename:string}
	 * @throws	Exception	When WhatsApp could not read it
	 */
	public function file()
	{
		$o = $this->object;
		if (empty($o->last_main_doc) || !is_readable(DOL_DATA_ROOT.'/'.$o->last_main_doc)) {
			if ($o->generateDocument((string) $o->model_pdf, $this->langs) <= 0) {
				throw new Exception('The PDF could not be made: '.$o->error);
			}
			$o->fetch($o->id);
		}
		$link = (string) $o->getLastMainDocLink($o->element, 1);
		if (!preg_match('/^https:\/\/[^\/]+\.[^\/]+\/.*hashp=\w+/', $link)) {
			throw new Exception('WhatsApp needs an https address to read the PDF from, and this Dolibarr has: '.(string) preg_replace('/\?.*/', '', $link));
		}
		return array('link' => $link, 'filename' => dol_sanitizeFileName($o->ref).'.pdf');
	}

	/**
	 * The person the document is addressed to, when the object names one.
	 *
	 * @return	Contact|null
	 */
	private function contact()
	{
		$codes = array('facture' => 'BILLING', 'propal' => 'CUSTOMER', 'commande' => 'CUSTOMER', 'shipping' => 'SHIPPING');
		$ids = isset($codes[$this->object->element]) ? $this->object->getIdContact('external', $codes[$this->object->element]) : array();
		if (!is_array($ids) || !$ids) {
			return null;
		}
		require_once DOL_DOCUMENT_ROOT.'/contact/class/contact.class.php';
		$contact = new Contact($this->db);
		return $contact->fetch((int) $ids[0]) > 0 ? $contact : null;
	}

	/**
	 * @param	string	$about	Kind of object
	 * @param	int		$id		Its id
	 * @return	CommonObject|null
	 */
	private function load($about, $id)
	{
		$classes = array('invoice' => array('/compta/facture/class/facture.class.php', 'Facture'), 'propal' => array('/comm/propal/class/propal.class.php', 'Propal'), 'commande' => array('/commande/class/commande.class.php', 'Commande'), 'expedition' => array('/expedition/class/expedition.class.php', 'Expedition'));
		require_once DOL_DOCUMENT_ROOT.$classes[$about][0];
		$object = new $classes[$about][1]($this->db);
		return $object->fetch($id) > 0 ? $object : null;
	}

	/**
	 * @param	float|string	$amount		Amount
	 * @param	string			$currency	Its code
	 * @return	string
	 */
	private function money($amount, $currency)
	{
		return self::text(price($amount, 0, $this->langs, 1, -1, 2)).' '.$currency;
	}

	/**
	 * @param	int|string	$date	A date
	 * @return	string
	 */
	private function day($date)
	{
		return $date ? self::text(dol_print_date($date, '%d/%m/%Y')) : '';
	}

	/**
	 * Whole days from today to a date: 0 today, -1 yesterday.
	 *
	 * @param	int|string	$date	A date
	 * @return	int
	 */
	public static function daysUntil($date)
	{
		return $date ? (int) round((strtotime(dol_print_date($date, '%Y-%m-%d').' 12:00') - strtotime(dol_print_date(dol_now(), '%Y-%m-%d').' 12:00')) / 86400) : 0;
	}

	/**
	 * WhatsApp takes no line breaks inside a value.
	 *
	 * @param	mixed	$value	A text
	 * @return	string
	 */
	private static function text($value)
	{
		return trim((string) preg_replace('/\s+/u', ' ', html_entity_decode((string) $value, ENT_QUOTES, 'UTF-8')));
	}
}
