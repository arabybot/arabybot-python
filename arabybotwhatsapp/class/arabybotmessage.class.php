<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/class/arabybotmessage.class.php
 * \ingroup arabybotwhatsapp
 * \brief   The queue of messages: an invoice or an order is never slowed down or broken by WhatsApp
 */

dol_include_once('/arabybotwhatsapp/class/arabybotapi.class.php');
dol_include_once('/arabybotwhatsapp/class/arabybotvalues.class.php');

/**
 * Each message has one reference, here and at ArabyBot: it can never go twice.
 */
class ArabyBotMessage
{
	/** After this many hours a message is too old to be useful. */
	const HOURS = 36;
	const ATTEMPTS = 12;
	/** The log keeps this many days. */
	const KEEP = 365;

	/** @var DoliDB */
	public $db;
	/** @var string	For the scheduled job */
	public $output = '';
	/** @var string */
	public $error = '';
	/** @var array<int,int>	Messages added by this very request: the page sends them at its end */
	public static $fresh = array();

	/**
	 * @param	DoliDB	$db	Database handler
	 */
	public function __construct($db)
	{
		$this->db = $db;
	}

	/**
	 * What the settings say about one message.
	 *
	 * @param	string	$event	One of ArabyBotEvents::ALL
	 * @return	array{on:bool,ar:string,fr:string,en:string,fields:array<int,string>,count:int}
	 */
	public static function rule($event)
	{
		$rules = json_decode(getDolGlobalString('ARABYBOTWHATSAPP_RULES'), true);
		$rule = is_array($rules) && is_array($rules[$event] ?? null) ? $rules[$event] : array();
		return $rule + array('on' => false, 'ar' => '', 'fr' => '', 'en' => '', 'fields' => ArabyBotEvents::ALL[$event]['fields'], 'templates' => array());
	}

	/**
	 * A list of days in the settings, smallest first.
	 *
	 * @param	string	$name		Constant
	 * @param	string	$default	When it is not set
	 * @return	array<int,int>
	 */
	public static function days($name, $default)
	{
		preg_match_all('/\d+/', getDolGlobalString($name, $default), $m);
		$days = array_values(array_unique(array_filter(array_map('intval', $m[0]), function ($d) {
			return $d > 0 && $d <= 90;
		})));
		sort($days);
		return $days;
	}

	/**
	 * The first hour messages may go, and the hour they stop.
	 *
	 * @return	array{0:int,1:int}
	 */
	public static function hours()
	{
		if (preg_match('/^(\d{1,2})\s*-\s*(\d{1,2})$/', trim(getDolGlobalString('ARABYBOTWHATSAPP_HOURS')), $m) && (int) $m[1] < (int) $m[2] && (int) $m[2] <= 24) {
			return array((int) $m[1], (int) $m[2]);
		}
		return array(9, 21);
	}

	/**
	 * @return	ArabyBotApi
	 */
	public static function api()
	{
		return new ArabyBotApi(getDolGlobalString('ARABYBOTWHATSAPP_API_KEY'), getDolGlobalString('ARABYBOTWHATSAPP_FROM'));
	}

	/**
	 * Put a message in the queue.
	 *
	 * @param	string	$event		One of ArabyBotEvents::ALL
	 * @param	int		$id			The object
	 * @param	string	$occasion	Makes the reference different when the same message may go again later
	 * @param	int		$byhand		1 when a person asked for it
	 * @return	int					Its id, 0 when it is there already or turned off, -1 on an error
	 */
	public function add($event, $id, $occasion = '', $byhand = 0)
	{
		global $conf;

		if ($id <= 0 || (!$byhand && !self::rule($event)['on'])) {
			return 0;
		}
		$reference = $event.'-'.$id.($occasion !== '' ? '-'.$occasion : '');
		$table = MAIN_DB_PREFIX.'arabybotwhatsapp_message';
		$found = $this->db->query("SELECT rowid FROM ".$table." WHERE reference = '".$this->db->escape($reference)."' AND entity = ".((int) $conf->entity));
		if (!$found || $this->db->num_rows($found)) {
			return $found ? 0 : -1;
		}
		$now = $this->db->idate(dol_now());
		$sql = "INSERT INTO ".$table." (entity, reference, event, fk_object, byhand, send_after, date_creation) VALUES (".((int) $conf->entity).", '".$this->db->escape($reference)."', '".$this->db->escape($event)."', ".((int) $id).", ".((int) $byhand).", '".$now."', '".$now."')";
		if (!$this->db->query($sql)) {
			$this->error = $this->db->lasterror();
			return -1;
		}
		return (int) $this->db->last_insert_id($table);
	}

	/**
	 * Unpaid invoices that reach one of the days in the settings. A day the job missed is caught by the next run.
	 *
	 * @return	void
	 */
	private function addDated()
	{
		global $conf;

		$day = function ($days) {
			return self::date($days); // Not dol_mktime(): it refuses the 32nd of a month.
		};
		$plans = array(
			array('invoice_reminder', self::days('ARABYBOTWHATSAPP_BEFORE', '2')),
			array('invoice_overdue', self::days('ARABYBOTWHATSAPP_AFTER', '3,10')),
		);
		foreach ($plans as $plan) {
			list($event, $days) = $plan;
			if (!$days || !self::rule($event)['on']) {
				continue;
			}
			// Two days more than the last one, for a job that was off. Older invoices are left alone.
			$from = $event === 'invoice_reminder' ? $day(0) : $day(-end($days) - 2);
			$to = $event === 'invoice_reminder' ? $day(end($days) + 1) : $day(0);
			$sql = "SELECT rowid, date_lim_reglement as due, date_valid FROM ".MAIN_DB_PREFIX."facture WHERE entity = ".((int) $conf->entity)." AND fk_statut = 1 AND paye = 0 AND type <> 2 AND type <> 4";
			$sql .= " AND date_lim_reglement >= '".$from."' AND date_lim_reglement < '".$to."'";
			$found = $this->db->query($sql);
			while ($found && ($row = $this->db->fetch_object($found))) {
				$due = $this->db->jdate($row->due);
				$left = ArabyBotValues::daysUntil($due);
				$stage = $event === 'invoice_reminder' ? self::next($days, $left) : self::last($days, -$left);
				// An invoice made today is told about by "new invoice".
				if ($stage !== null && !($event === 'invoice_reminder' && $row->date_valid && ArabyBotValues::daysUntil($this->db->jdate($row->date_valid)) === 0 && self::rule('invoice_new')['on'])) {
					$this->add($event, (int) $row->rowid, dol_print_date($due, '%Y%m%d').'-'.$stage);
				}
			}
		}
	}

	/**
	 * @param	int			$days	From today, less than 0 for days ago
	 * @param	int|null	$now	For the tests
	 * @return	string				2027-01-01
	 */
	public static function date($days, $now = null)
	{
		return date('Y-m-d', strtotime(($days < 0 ? '-' : '+').abs($days).' days', $now ?? time()));
	}

	/**
	 * The day in the list that this many days left belongs to: with 3 and 1, two days left is the "3" message.
	 *
	 * @param	array<int,int>	$days	From the settings
	 * @param	int				$left	Days left
	 * @return	int|null
	 */
	public static function next($days, $left)
	{
		foreach ($days as $day) {
			if ($day >= $left) {
				return $day;
			}
		}
		return null;
	}

	/**
	 * @param	array<int,int>	$days	From the settings
	 * @param	int				$passed	Days since the due date
	 * @return	int|null
	 */
	public static function last($days, $passed)
	{
		$found = null;
		foreach ($days as $day) {
			$found = $day <= $passed ? $day : $found;
		}
		return $found;
	}

	/**
	 * The scheduled job: finds the invoices to remind about, and sends what waits.
	 *
	 * @return	int	0 when it ran
	 */
	public function doScheduledJob()
	{
		if (getDolGlobalString('ARABYBOTWHATSAPP_API_KEY') === '') {
			$this->output = 'No send key yet.';
			return 0;
		}
		$table = MAIN_DB_PREFIX.'arabybotwhatsapp_message';
		$ago = function ($seconds) {
			return $this->db->idate(dol_now() - $seconds);
		};
		$this->addDated();
		// A run that died in the middle: sending it again is safe, the reference is the same.
		$this->db->query("UPDATE ".$table." SET status = 'waiting' WHERE status = 'sending' AND tms < '".$ago(900)."'");
		$this->db->query("UPDATE ".$table." SET status = 'skipped', note = 'It waited too long to be useful.' WHERE status = 'waiting' AND date_creation < '".$ago(self::HOURS * 3600)."'");
		$this->db->query("DELETE FROM ".$table." WHERE date_creation < '".$ago(self::KEEP * 86400)."'");
		$sent = $this->run();
		$this->output = $sent.' sent.';
		return 0;
	}

	/**
	 * Send what waits.
	 *
	 * @param	array<int,int>	$only		Only these messages
	 * @param	int				$seconds	How long it may take
	 * @return	int							Messages sent
	 */
	public function run($only = array(), $seconds = 45)
	{
		global $conf;

		$table = MAIN_DB_PREFIX.'arabybotwhatsapp_message';
		list($from, $until) = self::hours();
		$hour = (int) dol_print_date(dol_now(), '%H', 'tzserver');
		$sql = "SELECT * FROM ".$table." WHERE status = 'waiting' AND entity = ".((int) $conf->entity)." AND send_after <= '".$this->db->idate(dol_now())."'";
		if ($only) {
			$sql .= " AND rowid IN (".$this->db->sanitize(implode(',', array_map('intval', $only))).")";
		}
		if ($hour < $from || $hour >= $until) {
			$any = array_keys(array_filter(ArabyBotEvents::ALL, function ($e) {
				return $e['anytime'];
			}));
			$sql .= " AND (byhand = 1 OR event IN ('".implode("', '", $any)."'))";
		}
		$api = self::api();
		$end = microtime(true) + $seconds;
		$sent = $after = 0;
		while (microtime(true) < $end) {
			$found = $this->db->query($sql." AND rowid > ".((int) $after)." ORDER BY rowid LIMIT 1");
			$row = $found ? $this->db->fetch_object($found) : null;
			if (!$row) {
				break;
			}
			$after = (int) $row->rowid;
			// Another run may have taken it in the meantime.
			$took = $this->db->query("UPDATE ".$table." SET status = 'sending' WHERE rowid = ".$after." AND status = 'waiting'");
			if (!$took || !$this->db->affected_rows($took)) {
				continue;
			}
			$stop = false;
			$result = $this->send($api, $row, $stop);
			$set = array();
			foreach ($result as $name => $value) {
				$set[] = $name." = ".(is_int($value) ? $value : "'".$this->db->escape($value)."'");
			}
			$this->db->query("UPDATE ".$table." SET ".implode(', ', $set)." WHERE rowid = ".$after);
			$sent += $result['status'] === 'sent' ? 1 : 0;
			if ($stop) {
				break; // The key or the plan: the others would be refused the same way.
			}
		}
		return $sent;
	}

	/**
	 * @param	ArabyBotApi	$api	Connection
	 * @param	stdClass	$row	The message
	 * @param	bool		$stop	Set to true when the others would be refused the same way
	 * @return	array<string,int|string>	What to write in the message's row
	 */
	private function send($api, $row, &$stop)
	{
		$tries = array('attempts' => (int) $row->attempts + 1);
		$done = function ($status, $note = '', $more = array()) {
			return $more + array('status' => $status, 'note' => dol_trunc((string) $note, 240, 'right', 'UTF-8', 1));
		};
		$byhand = !empty($row->byhand);
		$who = array();
		try {
			$rule = self::rule($row->event);
			if (!$byhand && !$rule['on']) {
				return $done('skipped', 'This message was turned off.');
			}
			$v = new ArabyBotValues($this->db, $row->event, (int) $row->fk_object, $byhand);
			$who = $v->customer ? array('fk_soc' => (int) $v->customer->id, 'object_ref' => (string) $v->object->ref) : array();
			if ($v->skip !== '') {
				return $done('skipped', $v->skip, $who);
			}
			$consent = getDolGlobalString('ARABYBOTWHATSAPP_CONSENT');
			if ($consent !== '' && empty($v->customer->array_options['options_'.$consent])) {
				return $done('skipped', 'The customer has not agreed to WhatsApp messages.', $who);
			}
			if ($v->phone === '') {
				return $done('failed', 'The customer has no valid phone number.', $who);
			}
			$template = self::template($rule, (string) ($v->customer->default_lang ?: $GLOBALS['langs']->defaultlang));
			if ($template === null) {
				return $done('failed', 'No template is chosen for this message.', $who);
			}
			$variables = array();
			foreach ($rule['fields'] as $i => $field) {
				$variables[$template['names'][$i] ?? $i] = ($v->values[$field] ?? '') !== '' ? $v->values[$field] : '-';
			}
			$variables = array_slice($variables, 0, $template['count'], true);
			$answer = $api->send($v->phone, $template['name'], $template['language'], $variables, self::install().$row->reference, $template['file'] ? $v->file() : null);
			$this->tell($v, $row->event);
			return $done('sent', '', $who + $tries + array('api_id' => (string) ($answer['id'] ?? '')));
		} catch (ArabyBotApiException $e) {
			if ($e->kind === ArabyBotApiException::UNCERTAIN) {
				return $done('unknown', $e->getMessage(), $who + $tries);
			}
			if ($byhand || $e->kind === ArabyBotApiException::REFUSED || $tries['attempts'] >= self::ATTEMPTS) {
				return $done('failed', $e->getMessage(), $who + $tries);
			}
			$stop = $e->kind === ArabyBotApiException::ACCOUNT;
			// 5, 10, 20, 40 minutes, then every hour.
			return $done('waiting', $e->getMessage(), $who + $tries + array('send_after' => (string) $this->db->idate(dol_now() + min(3600, 300 * pow(2, min(6, (int) $row->attempts))))));
		} catch (Exception $e) {
			return $done('failed', $e->getMessage(), $who + $tries);
		}
	}

	/**
	 * The template for this customer's language: their own, then English, then whichever is chosen.
	 *
	 * @param	array<string,mixed>	$rule	From rule()
	 * @param	string				$lang	ar_SA, fr_FR...
	 * @return	array{name:string,language:string,names:array<int,string>|null,count:int,file:bool}|null
	 */
	public static function template($rule, $lang)
	{
		foreach (array(substr($lang, 0, 2), 'en', 'fr', 'ar') as $side) {
			if (!empty($rule[$side]) && !empty($rule['templates'][$rule[$side]])) {
				list($name, $language) = explode('|', $rule[$side], 2);
				return array('name' => $name, 'language' => $language) + $rule['templates'][$rule[$side]];
			}
		}
		return null;
	}

	/**
	 * Two Dolibarr installations on one ArabyBot account must not share references.
	 *
	 * @return	string
	 */
	public static function install()
	{
		global $conf, $dolibarr_main_url_root;

		return 'dolibarr-'.substr(sha1($dolibarr_main_url_root.'|'.$conf->entity), 0, 8).'-';
	}

	/**
	 * A line in the events of the invoice, order or customer.
	 *
	 * @param	ArabyBotValues	$v		What was sent
	 * @param	string			$event	One of ArabyBotEvents::ALL
	 * @return	void
	 */
	private function tell($v, $event)
	{
		global $langs, $user;

		if (!isModEnabled('agenda')) {
			return;
		}
		require_once DOL_DOCUMENT_ROOT.'/comm/action/class/actioncomm.class.php';
		$langs->load('arabybotwhatsapp@arabybotwhatsapp');
		$action = new ActionComm($this->db);
		$action->type_code = 'AC_OTH_AUTO';
		$action->code = 'AC_ARABYBOT';
		$action->label = $langs->transnoentities('ArabyBotSentLabel', $langs->transnoentities('ArabyBotEvent_'.$event), $v->object->ref);
		$action->datep = dol_now();
		$action->percentage = -1;
		$action->socid = $v->customer->id;
		$action->fk_element = $v->object->id;
		$action->elementid = $v->object->id;
		$action->elementtype = $v->object->element;
		$action->userownerid = $user->id > 0 ? $user->id : (int) $v->object->user_validation_id;
		if ($action->create($user) < 0) {
			dol_syslog('arabybotwhatsapp: no event was added: '.$action->error, LOG_WARNING);
		}
	}
}
