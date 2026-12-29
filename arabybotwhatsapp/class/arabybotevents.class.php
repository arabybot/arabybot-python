<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/class/arabybotevents.class.php
 * \ingroup arabybotwhatsapp
 * \brief   What a customer can be told about, with a ready text for each in Arabic, French and English
 */

/**
 * `fields` is the order of the values in the ready texts: {{1}} is the first one. `file` says that the ready template
 * carries the PDF. `anytime` is for news the customer is waiting for; the others keep to the hours in the settings.
 */
class ArabyBotEvents
{
	/** Every value a message can carry, with the example Meta asks for when a template is made. */
	const FIELDS = array(
		'customer' => 'Nile Trading', 'contact' => 'Sara Ali', 'number' => 'FA2612-0042', 'total' => '1,200.00 MAD', 'rest' => '700.00 MAD', 'due' => '05/01/2027', 'date' => '29/12/2026',
		'days' => '2', 'customer_ref' => 'PO-118', 'payment_link' => 'https://example.com/pay', 'carrier' => 'DHL', 'tracking' => '1Z999AA10123456784', 'tracking_link' => 'https://example.com/track/1Z999', 'company' => 'My Company',
	);

	const ALL = array(
		'invoice_new' => array(
			'about' => 'invoice', 'file' => true, 'anytime' => false, 'fields' => array('customer', 'number', 'total', 'due'),
			'ar' => "أهلًا {{1}}،\nصدرت فاتورتك رقم {{2}} بقيمة {{3}}، وموعد سدادها {{4}}. تجدها مرفقة مع هذه الرسالة.\nشكرًا لك.",
			'fr' => "Bonjour {{1}},\nVotre facture {{2}} d'un montant de {{3}} est jointe à ce message. Elle est à régler au plus tard le {{4}}.\nMerci.",
			'en' => "Hello {{1}},\nYour invoice {{2}} for {{3}} is attached. It is due on {{4}}.\nThank you.",
		),
		'invoice_reminder' => array(
			'about' => 'invoice', 'file' => true, 'anytime' => false, 'fields' => array('customer', 'number', 'rest', 'due'),
			'ar' => "أهلًا {{1}}،\nنذكّرك بالفاتورة رقم {{2}}. المتبقي منها {{3}}، وموعد السداد {{4}}.\nإن كنت قد دفعت فلا داعي لأي إجراء.",
			'fr' => "Bonjour {{1}},\nPetit rappel : pour la facture {{2}}, il reste {{3}} à régler au plus tard le {{4}}.\nSi vous avez déjà payé, ne tenez pas compte de ce message.",
			'en' => "Hello {{1}},\nA reminder about invoice {{2}}: {{3}} is due on {{4}}.\nIf you have already paid, there is nothing to do.",
		),
		'invoice_overdue' => array(
			'about' => 'invoice', 'file' => true, 'anytime' => false, 'fields' => array('customer', 'number', 'rest', 'due'),
			'ar' => "أهلًا {{1}}،\nلم يصلنا بعد سداد الفاتورة رقم {{2}}. المتبقي منها {{3}}، وكان موعدها {{4}}.\nإن كنت قد دفعت فأرسل لنا صورة التحويل، وإن احتجت إلى موعد آخر فأخبرنا به.",
			'fr' => "Bonjour {{1}},\nLa facture {{2}} n'est pas encore réglée : il reste {{3}}, à payer depuis le {{4}}.\nSi vous avez déjà payé, envoyez-nous le justificatif. S'il vous faut un délai, dites-le-nous.",
			'en' => "Hello {{1}},\nInvoice {{2}} is still open: {{3}} was due on {{4}}.\nIf you have already paid, please send us the receipt. If you need another date, tell us.",
		),
		'invoice_paid' => array(
			'about' => 'invoice', 'file' => false, 'anytime' => true, 'fields' => array('customer', 'number', 'total'),
			'ar' => "شكرًا {{1}}،\nاكتمل سداد الفاتورة رقم {{2}} بقيمة {{3}}، ولا يلزمك أي إجراء آخر.",
			'fr' => "Merci {{1}},\nLa facture {{2}} d'un montant de {{3}} est entièrement réglée. Vous n'avez rien d'autre à faire.",
			'en' => "Thank you {{1}},\nInvoice {{2}} for {{3}} is fully paid. There is nothing else to do.",
		),
		'proposal_new' => array(
			'about' => 'propal', 'file' => true, 'anytime' => false, 'fields' => array('customer', 'number', 'total', 'due'),
			'ar' => "أهلًا {{1}}،\nعرض السعر رقم {{2}} بقيمة {{3}} مرفق مع هذه الرسالة، وهو سارٍ حتى {{4}}.\nلأي سؤال عنه ردّ على هذه الرسالة.",
			'fr' => "Bonjour {{1}},\nVotre devis {{2}} d'un montant de {{3}} est joint à ce message. Il est valable jusqu'au {{4}}.\nPour toute question, répondez à ce message.",
			'en' => "Hello {{1}},\nYour quote {{2}} for {{3}} is attached. It is valid until {{4}}.\nFor any question, just answer this message.",
		),
		'order_new' => array(
			'about' => 'commande', 'file' => true, 'anytime' => true, 'fields' => array('customer', 'number', 'total'),
			'ar' => "أهلًا {{1}}،\nأكّدنا طلبك رقم {{2}} بقيمة {{3}}، وتفاصيله في الملف المرفق.\nنراسلك حين يخرج للشحن.",
			'fr' => "Bonjour {{1}},\nVotre commande {{2}} d'un montant de {{3}} est confirmée. Le détail est en pièce jointe.\nNous vous écrirons à son expédition.",
			'en' => "Hello {{1}},\nYour order {{2}} for {{3}} is confirmed. The details are attached.\nWe will write to you when it ships.",
		),
		'shipment_new' => array(
			'about' => 'expedition', 'file' => false, 'anytime' => true, 'fields' => array('customer', 'number', 'carrier', 'tracking'),
			'ar' => "أهلًا {{1}}،\nخرجت شحنتك رقم {{2}} مع {{3}}. رقم التتبع: {{4}}.\nنتمنى أن تصلك قريبًا.",
			'fr' => "Bonjour {{1}},\nVotre envoi {{2}} est parti avec {{3}}. Numéro de suivi : {{4}}.\nBonne réception.",
			'en' => "Hello {{1}},\nYour shipment {{2}} has left with {{3}}. Tracking number: {{4}}.\nIt will be with you soon.",
		),
	);

	/** What the button on each card sends. */
	const BUTTONS = array('invoicecard' => 'invoice_new', 'propalcard' => 'proposal_new', 'ordercard' => 'order_new', 'expeditioncard' => 'shipment_new');

	/** Dolibarr's own events. */
	const TRIGGERS = array('BILL_VALIDATE' => 'invoice_new', 'BILL_PAYED' => 'invoice_paid', 'PROPAL_VALIDATE' => 'proposal_new', 'ORDER_VALIDATE' => 'order_new', 'SHIPPING_VALIDATE' => 'shipment_new');

	/**
	 * The name to give the ready template in ArabyBot: the module picks it by itself.
	 *
	 * @param	string	$event	One of ALL
	 * @return	string
	 */
	public static function templateName($event)
	{
		return 'dolibarr_'.$event;
	}
}
