<?php
/* Copyright (C) 2026 ArabyHost <support@arabyhost.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 */

/**
 * \file    arabicdocs/admin/setup.php
 * \ingroup arabicdocs
 * \brief   Choose the Arabic templates as the default ones, and whether the total is written in words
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
dol_include_once('/arabicdocs/core/modules/modArabicDocs.class.php');
dol_include_once('/arabicdocs/class/arabicwords.class.php');

$langs->loadLangs(array('admin', 'bills', 'orders', 'propal', 'arabicdocs@arabicdocs'));

if (!$user->admin) {
	accessforbidden();
}

$action = GETPOST('action', 'aZ09');
$stock = array('invoice' => 'sponge', 'propal' => 'cyan', 'order' => 'eratosthene');
$names = array('invoice' => 'Invoices', 'propal' => 'Proposals', 'order' => 'CustomersOrders');

/*
 * Actions
 */

if ($action === 'words') {
	dolibarr_set_const($db, 'ARABICDOCS_NO_WORDS', GETPOSTINT('on') ? '' : '1', 'chaine', 0, '', $conf->entity);
	header('Location: '.$_SERVER['PHP_SELF']);
	exit;
}
if ($action === 'default') {
	foreach (modArabicDocs::TEMPLATES as $template) {
		if ($template[1] === GETPOST('kind', 'aZ09')) {
			dolibarr_set_const($db, $template[2], GETPOSTINT('on') ? $template[0] : $stock[$template[1]], 'chaine', 0, '', $conf->entity);
		}
	}
	header('Location: '.$_SERVER['PHP_SELF']);
	exit;
}

/*
 * View
 */

/**
 * An on or off switch that asks for the change with a form post's token.
 *
 * @param	string	$query	What the link says
 * @param	bool	$on		How it stands
 * @return	string
 */
function arabicdocs_switch($query, $on)
{
	global $langs;

	return '<a class="reposition" href="'.dol_escape_htmltag($_SERVER['PHP_SELF']).'?'.$query.'&on='.($on ? 0 : 1).'&token='.newToken().'">'.img_picto($langs->trans($on ? 'Enabled' : 'Disabled'), $on ? 'switch_on' : 'switch_off').'</a>';
}

llxHeader('', $langs->trans('ArabicDocsSetup'));
print load_fiche_titre($langs->trans('ArabicDocsSetup'), '<a href="'.DOL_URL_ROOT.'/admin/modules.php?restore_lastsearch_values=1">'.$langs->trans('BackToModuleList').'</a>', 'title_setup');
print '<span class="opacitymedium">'.$langs->trans('ArabicDocsSetupHelp').'</span><br><br>';

print '<table class="noborder centpercent"><tr class="liste_titre"><td>'.$langs->trans('ArabicDocsDefault').'</td><td class="center">'.$langs->trans('Status').'</td></tr>';
foreach (modArabicDocs::TEMPLATES as $template) {
	print '<tr class="oddeven"><td>'.$langs->trans($names[$template[1]]).'</td><td class="center">'.arabicdocs_switch('action=default&kind='.$template[1], getDolGlobalString($template[2]) === $template[0]).'</td></tr>';
}
print '</table><br>';

print '<table class="noborder centpercent"><tr class="liste_titre"><td>'.$langs->trans('ArabicDocsWords').'</td><td class="center">'.$langs->trans('Status').'</td></tr>';
$example = ArabicWords::amount(4389.5, $conf->currency);
print '<tr class="oddeven"><td>'.($example !== '' ? '<span dir="rtl">'.dol_escape_htmltag($example).'</span>' : $langs->trans('ArabicDocsNoCurrency', dol_escape_htmltag($conf->currency))).'</td><td class="center">'.arabicdocs_switch('action=words', !getDolGlobalString('ARABICDOCS_NO_WORDS')).'</td></tr></table>';

llxFooter();
$db->close();
