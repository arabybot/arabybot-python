<?php
/* The module inside a real Dolibarr: documents are validated and paid, and what would have been sent is read. Nothing is sent.
   In a fresh Dolibarr with this module in custom/, never in one with your data:  php tests/dolibarr.php /var/www/html */

if (!defined('NOSESSION')) {
	define('NOSESSION', '1');
}
$_SERVER['REQUEST_URI'] = '/';
$_SERVER['SCRIPT_NAME'] = 'dolibarr.php';
require ($argv[1] ?? '/var/www/html').'/master.inc.php';
foreach (array('core/lib/admin.lib.php', 'core/lib/files.lib.php', 'core/lib/pdf.lib.php', 'core/class/hookmanager.class.php', 'core/class/extrafields.class.php', 'core/class/html.form.class.php', 'user/class/user.class.php', 'societe/class/societe.class.php', 'contact/class/contact.class.php', 'product/class/product.class.php', 'compta/facture/class/facture.class.php', 'compta/paiement/class/paiement.class.php', 'comm/propal/class/propal.class.php', 'commande/class/commande.class.php', 'expedition/class/expedition.class.php') as $file) {
	require_once DOL_DOCUMENT_ROOT.'/'.$file;
}

$warnings = array();
error_reporting(E_ALL & ~E_DEPRECATED);
set_error_handler(function ($n, $text, $file, $line) {
	global $warnings;
	if ((error_reporting() & $n) && strpos($file, 'arabybot') !== false) {
		$warnings[] = basename($file).':'.$line.' '.$text;
	}
	return true;
});

$bad = $count = 0;
/**
 * @param	string	$what	What is looked at
 * @param	mixed	$wanted	The right value
 * @param	mixed	$got	The value
 * @return	void
 */
function is($what, $wanted, $got)
{
	global $bad, $count;
	$count++;
	if ($wanted !== $got) {
		$bad++;
	}
	echo $wanted === $got ? 'ok   '.$what : 'FAIL '.$what."\n     wanted ".json_encode($wanted, JSON_UNESCAPED_UNICODE)."\n     got    ".json_encode($got, JSON_UNESCAPED_UNICODE), "\n";
}
/**
 * @param	string	$name	Constant
 * @param	string	$value	Its value
 * @return	void
 */
function setting($name, $value)
{
	global $db, $conf;
	dolibarr_set_const($db, $name, $value, 'chaine', 0, '', 1);
	$conf->setValues($db);
	$conf->currency = 'MAD';
}
/**
 * @param	string	$sql	A query, with llx_ for the prefix
 * @return	stdClass|null	Its first row
 */
function row($sql)
{
	global $db;
	$found = $db->query(str_replace('llx_', MAIN_DB_PREFIX, $sql));
	return $found instanceof mysqli_result ? $db->fetch_object($found) : null;
}
/**
 * @return	stdClass	The newest message of the queue
 */
function newest()
{
	return row('SELECT * FROM llx_arabybotwhatsapp_message ORDER BY rowid DESC LIMIT 1');
}

setting('MAIN_LANG_DEFAULT', 'fr_FR');
setting('MAIN_INFO_SOCIETE_NOM', 'Atlas Bureau');
setting('MAIN_INFO_SOCIETE_COUNTRY', '12:MA:Maroc');
setting('MAIN_MONNAIE', 'MAD');
setting('MAIN_MULTILANGS', '1');
$user = new User($db);
$user->fetch(1);
foreach (array('modSociete', 'modFacture', 'modPropale', 'modCommande', 'modExpedition', 'modProduct', 'modBanque', 'modAgenda', 'modCron', 'modPaypal', 'modArabyBotWhatsApp') as $module) {
	$result = activateModule($module);
	if (!empty($result['errors'])) {
		is($module.' turned on', array(), $result['errors']);
	}
}
$conf->setValues($db);
$conf->currency = 'MAD';
$user->fetch(1);
method_exists($user, 'loadRights') ? $user->loadRights() : $user->getrights();
$mysoc = new Societe($db);
$mysoc->setMysoc($conf);
$langs->setDefaultLang('fr_FR');
$langs->loadLangs(array('main', 'bills'));
$hookmanager = new HookManager($db);
$dolibarr_main_url_root = 'https://erp.example.com';
echo 'Dolibarr ', DOL_VERSION, ', PHP ', PHP_VERSION, "\n";

dol_include_once('/arabybotwhatsapp/class/arabybotmessage.class.php');
is('one scheduled job', '1', (string) row("SELECT count(*) as n FROM llx_cronjob WHERE methodename = 'doScheduledJob' AND classesname LIKE '%arabybotmessage%'")->n);
setting('ARABYBOTWHATSAPP_API_KEY', 'abk_for_the_tests');
is('the key is not stored as it is', false, strpos((string) row("SELECT value FROM llx_const WHERE name = 'ARABYBOTWHATSAPP_API_KEY'")->value, 'abk_for') !== false);
is('and is read back', 'abk_for_the_tests', getDolGlobalString('ARABYBOTWHATSAPP_API_KEY'));

$sent = array();
$answer = array(200, array('success' => true, 'id' => 71));
ArabyBotApi::$transport = function ($method, $path, $body) use (&$sent, &$answer) {
	$sent[] = $body;
	return array($answer[0], json_encode($answer[1]));
};
$rules = array();
foreach (ArabyBotEvents::ALL as $event => $about) {
	$rules[$event] = array('on' => true, 'fields' => $about['fields'], 'templates' => array());
	foreach (array('ar', 'fr', 'en') as $side) {
		$rules[$event][$side] = 'dolibarr_'.$event.'|'.$side;
		$rules[$event]['templates']['dolibarr_'.$event.'|'.$side] = array('names' => null, 'count' => count($about['fields']), 'file' => $about['file']);
	}
}
setting('ARABYBOTWHATSAPP_HOURS', '0-24');

/**
 * @param	string	$name	Name
 * @param	string	$phone	Phone
 * @param	string	$code	Country
 * @param	string	$lang	Language
 * @return	Societe
 */
function customer($name, $phone, $code, $lang)
{
	global $db, $user;
	$s = new Societe($db);
	$s->name = $name;
	$s->client = 1;
	$s->code_client = '-1';
	$s->phone = $phone;
	$s->country_id = (int) row("SELECT rowid FROM llx_c_country WHERE code = '".$code."'")->rowid;
	$s->default_lang = $lang;
	$s->fetch($s->create($user));
	return $s;
}
/**
 * A validated invoice of 1 200 dirhams.
 *
 * @param	Societe	$customer	Who it is for
 * @param	int		$days		Until its due date, less than 0 when it has passed
 * @param	bool	$old		Made long ago, not today
 * @param	int		$type		2 for a credit note
 * @return	Facture
 */
function invoice($customer, $days, $old = false, $type = 0)
{
	global $db, $user;
	$f = new Facture($db);
	$f->socid = $customer->id;
	$f->type = $type;
	$f->date = dol_now() + min(0, $days - 1) * 86400;
	$f->cond_reglement_id = 1;
	$f->mode_reglement_id = 4;
	$f->fetch($f->create($user));
	$f->addline('Ramettes A4', 50, 20, 20);
	$f->fetch($f->id);
	$f->validate($user);
	$db->query('UPDATE '.MAIN_DB_PREFIX."facture SET date_lim_reglement = '".date('Y-m-d', strtotime(($days < 0 ? '-' : '+').abs($days).' days'))."'".($old ? ", date_valid = '2026-01-01'" : '').' WHERE rowid = '.((int) $f->id));
	$f->fetch($f->id);
	return $f;
}
/**
 * @param	Facture	$invoice	What is paid
 * @param	float	$amount		How much
 * @return	void
 */
function pay($invoice, $amount)
{
	global $db, $user;
	$p = new Paiement($db);
	$p->datepaye = dol_now();
	$p->amounts = array($invoice->id => $amount);
	$p->paiementid = 4;
	$p->create($user, 1);
	$invoice->fetch($invoice->id);
}
/**
 * @param	string[]	$contexts	Contexts of a page
 * @param	string		$method		Hook
 * @param	Facture|null	$object	What the page shows
 * @return	string					What was printed
 */
function page($contexts, $method, $object = null)
{
	global $db;
	$hooks = new HookManager($db);
	$hooks->initHooks(array('main'));
	$hooks->initHooks($contexts);
	$action = '';
	$parameters = array();
	ob_start();
	$hooks->executeHooks($method, $parameters, $object, $action);
	return (string) ob_get_clean();
}

$atlas = customer('Papeterie Atlas', '0661-23 45 67', 'MA', 'fr_FR');
$amal = customer('مكتبة الأمل & أولاده', '٠١٠٠١٢٣٤٥٦٧', 'EG', 'ar_EG');
$nobody = customer('Sans Numero', '', 'MA', 'fr_FR');
$message = new ArabyBotMessage($db);

invoice($atlas, 20);
is('messages are off until they are turned on', null, newest());
setting('ARABYBOTWHATSAPP_RULES', (string) json_encode($rules));

$f = invoice($atlas, 20);
is('queued when it is validated', array('invoice_new', 'waiting'), array(newest()->event, newest()->status));
is('nothing has left before the page is written', 0, count($sent));
$f->generateDocument('sponge', $langs);
page(array('invoicecard', 'globalcard'), 'printCommonFooter');
is('it leaves at the end of the page', 1, count($sent));
$b = $sent[0];
is('to the customer, in French', array('212661234567', 'dolibarr_invoice_new', 'fr'), array($b['to'], $b['template'], $b['language']));
is('name, number, due date', array('Papeterie Atlas', $f->ref, dol_print_date($f->date_lim_reglement, '%d/%m/%Y')), array($b['variables'][0], $b['variables'][1], $b['variables'][3]));
is('the total', 1, preg_match('/^1\W?200[.,]00 MAD$/u', $b['variables'][2]));
is('the PDF, by Dolibarr\'s share link', 1, preg_match('~^https://erp\.example\.com/document\.php\?hashp=\w{12,}$~', $b['header']['link']));
is('its name', $f->ref.'.pdf', $b['header']['filename']);
is('sent', array('sent', $f->ref), array(newest()->status, newest()->object_ref));
is('a line in the invoice\'s events', (string) $f->id, (string) (row("SELECT fk_element FROM llx_actioncomm WHERE code = 'AC_ARABYBOT' ORDER BY id DESC LIMIT 1")->fk_element ?? ''));
page(array('invoicecard', 'globalcard'), 'printCommonFooter');
is('never twice', array(1, 0), array(count($sent), $message->add('invoice_new', (int) $f->id)));
is('the button on the card', true, strpos(page(array('invoicecard', 'globalcard'), 'addMoreActionsButtons', $f), 'action=arabybotsend') !== false);
is('no button elsewhere', '', page(array('thirdpartycard', 'globalcard'), 'addMoreActionsButtons', $f));

invoice($amal, 5);
$message->run();
$b = end($sent);
is('Arabic, Arabic digits, an ampersand', array('201001234567', 'ar', 'مكتبة الأمل & أولاده'), array($b['to'], $b['language'], $b['variables'][0]));
is('the PDF was made for it', true, !empty($b['header']['link']));

invoice($nobody, 5);
$n = count($sent);
$message->run();
is('no phone number', array($n, 'failed', 'The customer has no valid phone number.'), array(count($sent), newest()->status, newest()->note));
invoice($atlas, 5, false, 2);
$message->run();
is('a credit note says nothing', array($n, 'skipped'), array(count($sent), newest()->status));

pay($f, 1200);
if (!$f->paye) {
	$f->setPaid($user);
}
$message->run();
$b = end($sent);
is('the payment', array('dolibarr_invoice_paid', false), array($b['template'], isset($b['header'])));

invoice($atlas, 2, true);
invoice($atlas, -4, true);
invoice($amal, -12, true);
invoice($atlas, -40, true);
$db->query('DELETE FROM '.MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status = 'waiting'");
$n = count($sent);
$message->doScheduledJob();
$got = array();
foreach (array_slice($sent, $n) as $b) {
	$got[] = $b['template'].' '.$b['language'];
}
sort($got);
is('two days before, four and twelve days after, not forty', array('dolibarr_invoice_overdue ar', 'dolibarr_invoice_overdue fr', 'dolibarr_invoice_reminder fr'), $got);
$n = count($sent);
$message->doScheduledJob();
is('the next job has nothing new', $n, count($sent));

$part = invoice($atlas, 2, true);
$db->query('DELETE FROM '.MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status = 'waiting'");
pay($part, 500);
$message->doScheduledJob();
$b = end($sent);
is('after a part payment, what is left', 1, preg_match('/^700[.,]00 MAD$/u', $b['variables'][2]));
$values = new ArabyBotValues($db, 'invoice_reminder', (int) $part->id);
is('the online payment link', 1, preg_match('~^https://erp\.example\.com/public/payment/newpayment\.php\?source=invoice&ref=~', $values->values['payment_link']));

$q = new Propal($db);
$q->socid = $atlas->id;
$q->date = $q->datep = dol_now();
$q->duree_validite = 15;
$q->cond_reglement_id = 1;
$q->mode_reglement_id = 4;
$q->fetch($q->create($user));
$q->addline('Ramettes A4', 50, 20, 20);
$q->fetch($q->id);
$q->valid($user);
$message->run();
$b = end($sent);
is('a quote with its last day and its PDF', array('dolibarr_proposal_new', date('d/m/Y', strtotime('+15 days')), true), array($b['template'], $b['variables'][3], !empty($b['header']['link'])));

$p = new Product($db);
$p->ref = 'A4';
$p->label = 'Ramettes A4';
$p->price = 50;
$p->price_base_type = 'HT';
$p->tva_tx = 20;
$p->status = $p->status_buy = 1;
$product = $p->create($user);
$o = new Commande($db);
$o->socid = $atlas->id;
$o->date = $o->date_commande = dol_now();
$o->cond_reglement_id = 1;
$o->mode_reglement_id = 4;
$o->fetch($o->create($user));
$o->addline('Ramettes A4', 50, 20, 20, 0, 0, $product);
$o->fetch($o->id);
$o->valid($user);
$message->run();
$b = end($sent);
is('an order with its PDF', array('dolibarr_order_new', $o->ref, true), array($b['template'], $b['variables'][1], !empty($b['header']['link'])));
$o->fetch($o->id);
$o->fetch_lines();
$e = new Expedition($db);
$e->socid = $atlas->id;
$e->origin = $e->origin_type = 'commande';
$e->origin_id = $o->id;
$e->tracking_number = '1Z999AA1';
$e->shipping_method_id = (int) row("SELECT rowid FROM llx_c_shipment_mode WHERE code = 'UPS'")->rowid;
$e->date_delivery = dol_now();
$e->weight = $e->sizeW = $e->sizeH = $e->sizeS = 1;
$e->weight_units = $e->size_units = 0;
$e->addline(0, $o->lines[0]->id, 20);
$e->fetch($e->create($user));
$e->valid($user);
$message->run();
$b = end($sent);
is('a shipment with its tracking number', array('dolibarr_shipment_new', 'UPS', '1Z999AA1'), array($b['template'], $b['variables'][2], $b['variables'][3]));

$answer = array(503, array('success' => false));
invoice($atlas, 30);
$message->run();
is('ArabyBot is away: it waits', array('waiting', '1'), array(newest()->status, (string) newest()->attempts));
$db->query('UPDATE '.MAIN_DB_PREFIX."arabybotwhatsapp_message SET send_after = '2026-01-01' WHERE status = 'waiting'");
$answer = array(200, array('success' => true, 'id' => 72));
$message->run();
is('then it goes', 'sent', newest()->status);
$answer = array(202, array('success' => false));
invoice($atlas, 30);
$message->run();
is('it may have arrived: not again', 'unknown', newest()->status);
$answer = array(422, array('success' => false, 'error_code' => 'BAD_PHONE', 'message_en' => 'The number is wrong.'));
invoice($atlas, 30);
$message->run();
is('refused, with the reason', array('failed', 'The number is wrong.'), array(newest()->status, newest()->note));
$answer = array(402, array('success' => false, 'error_code' => 'MONTHLY_LIMIT'));
invoice($atlas, 30);
invoice($atlas, 30);
$n = count($sent);
$message->run();
is('the plan\'s limit stops the others too', 1, count($sent) - $n);
$db->query('DELETE FROM '.MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status = 'waiting'");
$answer = array(200, array('success' => true, 'id' => 73));

setting('ARABYBOTWHATSAPP_HOURS', date('G') < 12 ? '22-23' : '1-2');
$f = invoice($atlas, 30);
$n = count($sent);
$message->run();
is('outside the hours it waits', array($n, 'waiting'), array(count($sent), newest()->status));
$message->add('invoice_new', (int) $f->id, 'hand', 1);
$message->run();
is('by hand it goes', $n + 1, count($sent));
setting('ARABYBOTWHATSAPP_HOURS', '0-24');
$db->query('DELETE FROM '.MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status = 'waiting'");

$fields = new ExtraFields($db);
$fields->addExtraField('whatsapp_ok', 'WhatsApp', 'boolean', '1', '', 'societe');
unset($GLOBALS['extrafields']);
setting('ARABYBOTWHATSAPP_CONSENT', 'whatsapp_ok');
invoice($atlas, 30);
$n = count($sent);
$message->run();
is('a customer who has not agreed', array($n, 'skipped'), array(count($sent), newest()->status));
$atlas->array_options['options_whatsapp_ok'] = 1;
$atlas->insertExtraFields();
invoice($atlas, 30);
$message->run();
is('and one who has', $n + 1, count($sent));
setting('ARABYBOTWHATSAPP_CONSENT', '');

$dolibarr_main_url_root = 'http://localhost/dolibarr';
invoice($atlas, 30);
$message->run();
is('without https it says why', array('failed', 1), array(newest()->status, preg_match('/https/', newest()->note)));
$dolibarr_main_url_root = 'https://erp.example.com';

$c = new Contact($db);
$c->socid = $atlas->id;
$c->lastname = 'Alaoui';
$c->phone_mobile = '0677 88 99 00';
$c->country_id = $atlas->country_id;
$c->statut = 1;
$contact = $c->create($user);
$f = invoice($atlas, 30);
$f->add_contact($contact, 'BILLING', 'external');
$message->run();
is('the billing contact\'s mobile first', '212677889900', end($sent)['to']);

unActivateModule('modArabyBotWhatsApp');
activateModule('modArabyBotWhatsApp');
$conf->setValues($db);
is('turned off and on: one job, the settings stayed', array('1', true), array((string) row("SELECT count(*) as n FROM llx_cronjob WHERE classesname LIKE '%arabybotmessage%'")->n, getDolGlobalString('ARABYBOTWHATSAPP_RULES') !== ''));
is('no PHP warnings', array(), array_values(array_unique($warnings)));

echo $bad ? $bad.' of '.$count." failed\n" : $count." passed\n";
exit($bad ? 1 : 0);
