<?php
/* Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabybotwhatsapp/admin/setup.php
 * \ingroup arabybotwhatsapp
 * \brief   The connection, which template each message uses, and the last messages
 */

// Load Dolibarr environment
$res = 0;
foreach (array('../../main.inc.php', '../../../main.inc.php') as $path) {
	if (!$res && file_exists($path)) {
		$res = @include $path;
	}
}
if (!$res) {
	die('Include of main fails');
}

require_once DOL_DOCUMENT_ROOT.'/core/lib/admin.lib.php';
require_once DOL_DOCUMENT_ROOT.'/core/class/html.form.class.php';
require_once DOL_DOCUMENT_ROOT.'/core/class/extrafields.class.php';
dol_include_once('/arabybotwhatsapp/class/arabybotmessage.class.php');

$langs->loadLangs(array('admin', 'arabybotwhatsapp@arabybotwhatsapp'));

if (!$user->admin) {
	accessforbidden();
}

$action = GETPOST('action', 'aZ09');
$tab = GETPOST('tab', 'aZ09');
$tab = in_array($tab, array('settings', 'messages', 'log'), true) ? $tab : 'settings';
$self = $_SERVER['PHP_SELF'];
$form = new Form($db);
$table = MAIN_DB_PREFIX.'arabybotwhatsapp_message';

$extrafields = new ExtraFields($db);
$extrafields->fetch_name_optionals_label('societe');
$consents = array();
foreach ((array) ($extrafields->attributes['societe']['type'] ?? array()) as $name => $type) {
	if ($type === 'boolean') {
		$consents[$name] = $langs->trans($extrafields->attributes['societe']['label'][$name]);
	}
}

/*
 * Actions
 */

if ($action === 'save') {
	$key = trim(GETPOST('api_key', 'password'));
	$hours = trim(GETPOST('hours', 'alphanohtml'));
	$bad = '';
	if ($key !== '' && !preg_match('/^abk_\w+$/', $key)) {
		$bad = 'ArabyBotBadKey';
	} elseif (!preg_match('/^(\d{1,2})\s*-\s*(\d{1,2})$/', $hours, $m) || (int) $m[1] >= (int) $m[2] || (int) $m[2] > 24) {
		$bad = 'ArabyBotBadHours';
	}
	if ($bad !== '') {
		setEventMessages($langs->trans($bad), null, 'errors');
	} else {
		if ($key !== '') {
			dolibarr_set_const($db, 'ARABYBOTWHATSAPP_API_KEY', $key, 'chaine', 0, '', $conf->entity); // Left empty, the saved one stays.
		}
		dolibarr_set_const($db, 'ARABYBOTWHATSAPP_FROM', (string) preg_replace('/\D+/', '', GETPOST('from', 'alphanohtml')), 'chaine', 0, '', $conf->entity);
		dolibarr_set_const($db, 'ARABYBOTWHATSAPP_HOURS', $hours, 'chaine', 0, '', $conf->entity);
		foreach (array('BEFORE', 'AFTER') as $list) {
			preg_match_all('/\d+/', GETPOST(strtolower($list), 'alphanohtml'), $days);
			dolibarr_set_const($db, 'ARABYBOTWHATSAPP_'.$list, implode(',', $days[0]) ?: '0', 'chaine', 0, '', $conf->entity);
		}
		$consent = GETPOST('consent', 'aZ09');
		dolibarr_set_const($db, 'ARABYBOTWHATSAPP_CONSENT', isset($consents[$consent]) ? $consent : '', 'chaine', 0, '', $conf->entity);
		setEventMessages($langs->trans('SetupSaved'), null);
	}
	header('Location: '.$self);
	exit;
}

$templates = array();
$numbers = array();
$problem = '';
$connected = false;
if (getDolGlobalString('ARABYBOTWHATSAPP_API_KEY') !== '' && $tab !== 'log') {
	try {
		$me = ArabyBotMessage::api()->me();
		$numbers = (array) ($me['numbers'] ?? array());
		$templates = ArabyBotMessage::api()->templates();
		$connected = true;
	} catch (ArabyBotApiException $e) {
		$problem = $e->getMessage();
	}
}

if ($action === 'saverules' && $connected) {
	$rules = array();
	$errors = array();
	foreach (ArabyBotEvents::ALL as $event => $about) {
		$rule = array('on' => GETPOSTINT($event.'_on') === 1, 'templates' => array(), 'fields' => array());
		$counts = array();
		foreach (array('ar', 'fr', 'en') as $side) {
			$chosen = GETPOST($event.'_'.$side, 'alphanohtml');
			$rule[$side] = isset($templates[$chosen]) ? $chosen : '';
			if ($rule[$side] !== '') {
				$t = $templates[$chosen];
				$rule['templates'][$chosen] = array('names' => $t['names'], 'count' => $t['count'], 'file' => $t['file']);
				$counts[$t['count']] = true;
			}
		}
		if ($rule['on'] && !$counts) {
			$errors[] = $langs->trans('ArabyBotEvent_'.$event).': '.$langs->trans('ArabyBotNeedsTemplate');
			$rule['on'] = false;
		}
		if (count($counts) > 1) {
			$errors[] = $langs->trans('ArabyBotEvent_'.$event).': '.$langs->trans('ArabyBotNeedsSame');
			$rule['on'] = false;
		}
		for ($i = 0; $i < ($counts ? max(array_keys($counts)) : 0); $i++) {
			$field = GETPOST($event.'_f'.$i, 'aZ09');
			$rule['fields'][] = isset(ArabyBotEvents::FIELDS[$field]) ? $field : ($about['fields'][$i] ?? 'customer');
		}
		if (!$counts) {
			unset($rule['fields']);
		}
		$rules[$event] = $rule;
	}
	dolibarr_set_const($db, 'ARABYBOTWHATSAPP_RULES', (string) json_encode($rules, JSON_UNESCAPED_UNICODE), 'chaine', 0, '', $conf->entity);
	if ($errors) {
		setEventMessages('', $errors, 'warnings');
	}
	setEventMessages($langs->trans('SetupSaved'), null);
	header('Location: '.$self.'?tab=messages');
	exit;
}

if ($action === 'test' && $connected) {
	$event = GETPOST('event', 'aZ09');
	$phone = (string) preg_replace('/\D+/', '', GETPOST('phone', 'alphanohtml'));
	$rule = isset(ArabyBotEvents::ALL[$event]) ? ArabyBotMessage::rule($event) : array();
	$template = $rule ? ArabyBotMessage::template($rule, GETPOST('side', 'aZ09')) : null;
	if (!$template || strlen($phone) < 8) {
		setEventMessages($langs->trans('ArabyBotTestMissing'), null, 'errors');
	} else {
		$variables = array();
		for ($i = 0; $i < $template['count']; $i++) {
			$variables[$template['names'][$i] ?? $i] = ArabyBotEvents::FIELDS[$rule['fields'][$i] ?? 'customer'];
		}
		try {
			ArabyBotMessage::api()->send($phone, $template['name'], $template['language'], $variables, ArabyBotMessage::install().'test-'.bin2hex(random_bytes(6)), $template['file'] ? array('link' => 'https://arabybot.com/downloads/dolibarr-sample.pdf', 'filename' => 'FA2612-0042.pdf') : null);
			setEventMessages($langs->trans('ArabyBotSent'), null);
		} catch (ArabyBotApiException $e) {
			setEventMessages($langs->trans('ArabyBotNotSent').' '.$e->getMessage(), null, 'errors');
		}
	}
	header('Location: '.$self.'?tab=messages');
	exit;
}

if ($action === 'sendnow') {
	$message = new ArabyBotMessage($db);
	$message->doScheduledJob();
	setEventMessages($message->output, null);
	header('Location: '.$self.'?tab=log');
	exit;
}

/*
 * View
 */

llxHeader('', $langs->trans('ArabyBotWhatsAppSetup'));
print load_fiche_titre($langs->trans('ArabyBotWhatsAppSetup'), '<a href="'.DOL_URL_ROOT.'/admin/modules.php?restore_lastsearch_values=1">'.$langs->trans('BackToModuleList').'</a>', 'title_setup');

$head = array();
foreach (array('settings' => 'ArabyBotTabSettings', 'messages' => 'ArabyBotTabMessages', 'log' => 'ArabyBotTabLog') as $name => $label) {
	$head[] = array($self.'?tab='.$name, $langs->trans($label), $name);
}
print dol_get_fiche_head($head, $tab, '', -1);

/**
 * One line of the settings: a name, its box and a word of help.
 *
 * @param	string	$label	Translation key
 * @param	string	$html	The box
 * @param	string	$help	Translation key
 * @return	void
 */
function arabybot_line($label, $html, $help)
{
	global $langs;

	print '<tr class="oddeven"><td class="titlefield tdtop">'.$langs->trans($label).'</td><td>'.$html.'<br><span class="opacitymedium small">'.$langs->trans($help).'</span></td></tr>';
}

if ($tab === 'settings') {
	$key = getDolGlobalString('ARABYBOTWHATSAPP_API_KEY');
	if ($connected) {
		$list = array();
		foreach ($numbers as $n) {
			$list[] = '<span dir="ltr">+'.dol_escape_htmltag((string) ($n['number'] ?? '')).'</span>'.(!empty($n['name']) ? ' ('.dol_escape_htmltag($n['name']).')' : '');
		}
		print info_admin($langs->trans('ArabyBotConnected').' '.implode(', ', $list), 0, 0, '1', 'info');
	} elseif ($problem !== '') {
		print info_admin($langs->trans('ArabyBotProblem').' '.dol_escape_htmltag($problem), 0, 0, '1', 'error');
	} else {
		print info_admin($langs->trans('ArabyBotStart', 'https://arabybot.com/integrations/dolibarr?lang='.(in_array(substr($langs->defaultlang, 0, 2), array('ar', 'fr'), true) ? substr($langs->defaultlang, 0, 2) : 'en')));
	}
	if (strpos((string) $dolibarr_main_url_root, 'https://') !== 0) {
		print info_admin($langs->trans('ArabyBotNoHttps', dol_escape_htmltag((string) $dolibarr_main_url_root)), 0, 0, '1', 'warning');
	}
	if (!isModEnabled('cron')) {
		print info_admin($langs->trans('ArabyBotNoCron'), 0, 0, '1', 'warning');
	}
	print '<form method="POST" action="'.dol_escape_htmltag($self).'"><input type="hidden" name="token" value="'.newToken().'"><input type="hidden" name="action" value="save"><div class="div-table-responsive-no-min"><table class="noborder centpercent">';
	arabybot_line('ArabyBotKey', '<input type="password" class="minwidth400 maxwidth200onsmartphone" name="api_key" autocomplete="new-password" placeholder="'.($key !== '' ? dol_escape_htmltag($langs->trans('ArabyBotKeySaved', substr($key, -4))) : 'abk_...').'">', 'ArabyBotKeyHelp');
	arabybot_line('ArabyBotFrom', '<input type="text" class="minwidth200 maxwidth200onsmartphone" name="from" dir="ltr" value="'.dol_escape_htmltag(getDolGlobalString('ARABYBOTWHATSAPP_FROM')).'">', 'ArabyBotFromHelp');
	arabybot_line('ArabyBotHours', '<input type="text" class="width75" name="hours" dir="ltr" value="'.implode('-', ArabyBotMessage::hours()).'">', 'ArabyBotHoursHelp');
	arabybot_line('ArabyBotBefore', '<input type="text" class="width75" name="before" dir="ltr" value="'.implode(',', ArabyBotMessage::days('ARABYBOTWHATSAPP_BEFORE', '2')).'">', 'ArabyBotBeforeHelp');
	arabybot_line('ArabyBotAfter', '<input type="text" class="width75" name="after" dir="ltr" value="'.implode(',', ArabyBotMessage::days('ARABYBOTWHATSAPP_AFTER', '3,10')).'">', 'ArabyBotAfterHelp');
	arabybot_line('ArabyBotConsent', $form->selectarray('consent', $consents, getDolGlobalString('ARABYBOTWHATSAPP_CONSENT'), $langs->trans('ArabyBotConsentNone'), 0, 0, '', 0, 0, 0, '', 'minwidth200 maxwidth200onsmartphone'), 'ArabyBotConsentHelp');
	print '</table></div><div class="center">'.$form->buttonsSaveCancel('Save', '').'</div></form>';
}

if ($tab === 'messages' && !$connected) {
	print info_admin($problem !== '' ? $langs->trans('ArabyBotProblem').' '.dol_escape_htmltag($problem) : $langs->trans('ArabyBotKeyFirst'), 0, 0, '1', 'warning');
}
if ($tab === 'messages' && $connected) {
	$fields = array();
	foreach (array_keys(ArabyBotEvents::FIELDS) as $field) {
		$fields[$field] = $langs->trans('ArabyBotField_'.$field);
	}
	print '<span class="opacitymedium">'.$langs->trans('ArabyBotMessagesHelp').'</span><br><br>';
	print '<form method="POST" action="'.dol_escape_htmltag($self).'"><input type="hidden" name="token" value="'.newToken().'"><input type="hidden" name="action" value="saverules"><input type="hidden" name="tab" value="messages">';
	print '<div class="div-table-responsive-no-min"><table class="noborder centpercent"><tr class="liste_titre"><td>'.$langs->trans('ArabyBotMessage').'</td><td>'.$langs->trans('ArabyBotTemplates').'</td><td>'.$langs->trans('ArabyBotFields').'</td></tr>';
	foreach (ArabyBotEvents::ALL as $event => $about) {
		$rule = ArabyBotMessage::rule($event);
		$mine = ArabyBotEvents::templateName($event);
		$selects = '';
		$count = 0;
		foreach (array('ar' => 'العربية', 'fr' => 'Français', 'en' => 'English') as $side => $label) {
			$options = array();
			foreach ($templates as $name => $t) {
				$options[$name] = $t['name'].' ('.$t['language'].($t['file'] ? ', PDF' : '').')'.($t['status'] === 'PENDING' ? ' - '.$langs->trans('ArabyBotPending') : '');
			}
			$chosen = $rule[$side];
			foreach (array_keys($templates) as $name) {
				$chosen = $chosen === '' && strpos($name, $mine.'|'.$side) === 0 ? $name : $chosen;
			}
			$count = max($count, isset($templates[$chosen]) ? $templates[$chosen]['count'] : 0);
			$selects .= '<div class="paddingbottom"><span class="inline-block width75">'.$label.'</span> '.$form->selectarray($event.'_'.$side, $options, $chosen, 1, 0, 0, '', 0, 0, 0, '', 'minwidth200 maxwidth300 maxwidth200onsmartphone').'</div>';
		}
		$values = '';
		for ($i = 0; $i < $count; $i++) {
			$values .= '<div class="paddingbottom"><span dir="ltr">{{'.($i + 1).'}}</span> '.$form->selectarray($event.'_f'.$i, $fields, $rule['fields'][$i] ?? ($about['fields'][$i] ?? 'customer'), 0, 0, 0, '', 0, 0, 0, '', 'minwidth150 maxwidth200onsmartphone').'</div>';
		}
		$ready = '';
		foreach (array('ar', 'fr', 'en') as $side) {
			$ready .= '<div class="paddingbottom" dir="'.($side === 'ar' ? 'rtl' : 'ltr').'" style="white-space:pre-line;border-inline-start:3px solid #25d366;padding-inline-start:10px;margin:8px 0;text-align:start">'.dol_escape_htmltag($about[$side], 0, 1).'</div>';
		}
		$samples = array();
		foreach ($about['fields'] as $i => $field) {
			$samples[] = '<span dir="ltr" class="nowrap">{{'.($i + 1).'}} = '.dol_escape_htmltag(ArabyBotEvents::FIELDS[$field]).'</span>';
		}
		print '<tr class="oddeven"><td class="tdtop"><label><input type="checkbox" name="'.$event.'_on" value="1"'.($rule['on'] ? ' checked' : '').'> <b>'.$langs->trans('ArabyBotEvent_'.$event).'</b></label><br><span class="opacitymedium small">'.$langs->trans('ArabyBotWhen_'.$event).'</span>';
		print '<details class="paddingtop"><summary>'.$langs->trans('ArabyBotReady').'</summary><div class="small">'.str_replace($mine, '<b>'.$mine.'</b>', $langs->trans($about['file'] ? 'ArabyBotReadyHelpFile' : 'ArabyBotReadyHelp', $mine)).$ready.$langs->trans('ArabyBotSamples').' '.implode(' &middot; ', $samples).'</div></details></td>';
		print '<td class="tdtop">'.$selects.'</td><td class="tdtop">'.($values !== '' ? $values : '<span class="opacitymedium small">'.$langs->trans('ArabyBotChooseFirst').'</span>').'</td></tr>';
	}
	print '</table></div><div class="center">'.$form->buttonsSaveCancel('Save', '').'</div></form><br>';

	print load_fiche_titre($langs->trans('ArabyBotTest'), '', '');
	print '<form method="POST" action="'.dol_escape_htmltag($self).'"><input type="hidden" name="token" value="'.newToken().'"><input type="hidden" name="action" value="test"><input type="hidden" name="tab" value="messages">';
	$events = array();
	foreach (array_keys(ArabyBotEvents::ALL) as $event) {
		$events[$event] = $langs->trans('ArabyBotEvent_'.$event);
	}
	print $form->selectarray('event', $events, '').' '.$form->selectarray('side', array('ar' => 'العربية', 'fr' => 'Français', 'en' => 'English'), substr($langs->defaultlang, 0, 2)).' <input type="text" name="phone" dir="ltr" class="minwidth150" placeholder="+212 6..."> <input type="submit" class="button small" value="'.$langs->trans('ArabyBotTestSend').'"><br><span class="opacitymedium small">'.$langs->trans('ArabyBotTestHelp').'</span></form>';
}

if ($tab === 'log') {
	print '<div class="right"><a class="button small" href="'.dol_escape_htmltag($self).'?tab=log&action=sendnow&token='.newToken().'">'.$langs->trans('ArabyBotSendNow').'</a></div>';
	print '<div class="div-table-responsive-no-min"><table class="noborder centpercent"><tr class="liste_titre"><td>'.$langs->trans('Date').'</td><td>'.$langs->trans('ArabyBotMessage').'</td><td>'.$langs->trans('Ref').'</td><td>'.$langs->trans('ThirdParty').'</td><td>'.$langs->trans('Status').'</td></tr>';
	$found = $db->query("SELECT m.*, s.nom as name FROM ".$table." as m LEFT JOIN ".MAIN_DB_PREFIX."societe as s ON s.rowid = m.fk_soc WHERE m.entity = ".((int) $conf->entity)." ORDER BY m.rowid DESC LIMIT 100");
	$any = false;
	while ($found && ($row = $db->fetch_object($found))) {
		$any = true;
		$badge = array('sent' => 'status4', 'waiting' => 'status1', 'sending' => 'status1', 'unknown' => 'status7', 'failed' => 'status8', 'skipped' => 'status5');
		print '<tr class="oddeven"><td class="nowraponall">'.dol_print_date($db->jdate($row->date_creation), 'dayhour').'</td><td>'.$langs->trans('ArabyBotEvent_'.$row->event).'</td><td>'.dol_escape_htmltag($row->object_ref).'</td><td>'.dol_escape_htmltag((string) $row->name).'</td>';
		print '<td><span class="badge badge-'.($badge[$row->status] ?? 'status5').'">'.$langs->trans('ArabyBotStatus_'.$row->status).'</span> <span class="opacitymedium small">'.dol_escape_htmltag($row->note).'</span></td></tr>';
	}
	if (!$any) {
		print '<tr class="oddeven"><td colspan="5"><span class="opacitymedium">'.$langs->trans('ArabyBotLogEmpty').'</span></td></tr>';
	}
	print '</table></div>';
}

print dol_get_fiche_end();
llxFooter();
$db->close();
