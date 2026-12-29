<?php
/* Tests that need no Dolibarr: phone numbers, the answers of ArabyBot, the days of the reminders. Run: php tests/run.php */

error_reporting(E_ALL);
set_error_handler(function ($n, $m, $f, $l) {
	throw new ErrorException($m, 0, $n, $f, $l);
});
$base = dirname(__DIR__).'/arabybotwhatsapp';
/**
 * Dolibarr's own function, for files of this module.
 *
 * @param	string	$path	/arabybotwhatsapp/...
 * @return	bool
 */
function dol_include_once($path)
{
	return (bool) require_once dirname(__DIR__).$path;
}
require $base.'/class/arabybotmessage.class.php';

$bad = 0;
$count = 0;
$is = function ($what, $wanted, $got) use (&$bad, &$count) {
	$count++;
	if ($wanted !== $got) {
		$bad++;
		echo 'FAIL ', $what, "\n  wanted ", json_encode($wanted, JSON_UNESCAPED_UNICODE), "\n  got    ", json_encode($got, JSON_UNESCAPED_UNICODE), "\n";
	}
};

foreach (array(
	array('01001234567', 'EG', '201001234567'), array('+20 100 123 4567', 'EG', '201001234567'), array('0020 100 123 4567', 'SA', '201001234567'), array('201001234567', 'EG', '201001234567'),
	array('٠١٠٠١٢٣٤٥٦٧', 'EG', '201001234567'), array('0612345678', 'FR', '33612345678'), array('+33 (0)6 12 34 56 78', 'FR', '33612345678'), array('06.12.34.56.78', 'fr', '33612345678'), array('0661-234567', 'MA', '212661234567'),
	array('0501234567', 'SA', '966501234567'), array('966501234567', 'SA', '966501234567'), array('20 123 456', 'TN', '21620123456'), array('0551234567', 'DZ', '213551234567'), array('0701020304', 'CI', '2250701020304'), array('312 345 6789', 'IT', '393123456789'),
	array('(201) 555-0123', 'US', '12015550123'), array('1 201 555 0123', 'US', '12015550123'), array('8 912 345-67-89', 'RU', '79123456789'), array('06 20 123 4567', 'HU', '36201234567'),
	array('011 15-2345-6789', 'AR', '5491123456789'), array('0351 15 234-5678', 'AR', '5493512345678'), array('8 029 491-19-11', 'BY', '375294911911'), array('06 03 12 34', 'GA', '24106031234'),
	array('0612345678', '', ''), array('', 'FR', ''), array('call me', 'FR', ''), array('123', 'FR', ''), array(null, null, ''),
) as $c) {
	$is('phone '.$c[0].' '.$c[1], $c[2], ArabyBotPhone::of($c[0], $c[1]));
}

$is('over the end of a month', '2027-01-01', ArabyBotMessage::date(3, mktime(20, 0, 0, 12, 29, 2026)));
$is('back over its start', '2026-02-26', ArabyBotMessage::date(-5, mktime(1, 0, 0, 3, 3, 2026)));
$is('today', '2026-12-31', ArabyBotMessage::date(0, mktime(23, 59, 0, 12, 31, 2026)));
$is('two days left, 5 and 1', 5, ArabyBotMessage::next(array(1, 5), 2));
$is('nothing that far', null, ArabyBotMessage::next(array(1, 5), 6));
$is('due today', 1, ArabyBotMessage::next(array(1, 5), 0));
$is('four days late', 3, ArabyBotMessage::last(array(3, 10), 4));
$is('one day late', null, ArabyBotMessage::last(array(3, 10), 1));

$file = array('link' => 'https://example.com/file.pdf', 'filename' => 'file.pdf');
$t = function ($name, $status, $example, $category = 'UTILITY') {
	return array('name' => $name, 'language' => 'en', 'status' => $status, 'category' => $category, 'body' => '', 'example' => array('to' => '20XXXXXXXX', 'template' => $name, 'language' => 'en') + $example);
};
ArabyBotApi::$transport = function () use ($t, $file) {
	return array(200, json_encode(array('success' => true, 'templates' => array(
		$t('b_plain', 'APPROVED', array('variables' => array('VALUE_1', 'VALUE_2'))), $t('a_pdf', 'APPROVED', array('variables' => array('VALUE_1'), 'header' => $file)), $t('c_named', 'PENDING', array('variables' => array('name' => 'NAME'))),
		$t('d_picture', 'APPROVED', array('header' => 'https://example.com/image.jpg')), $t('e_button', 'APPROVED', array('buttons' => array('LINK_END'))), $t('f_refused', 'REJECTED', array()), $t('g_code', 'APPROVED', array('variables' => array('VALUE_1')), 'AUTHENTICATION'),
	))));
};
$list = (new ArabyBotApi('abk_x'))->templates();
$is('templates the module can fill', array('a_pdf|en', 'b_plain|en', 'c_named|en'), array_keys($list));
$is('with a file', array(true, false, false), array_column($list, 'file'));
$is('by name', array(null, null, array('name')), array_column($list, 'names'));

foreach (array(
	array(200, '{"success":true,"id":7}', '', ''), array(0, '', 'later', 'NO_ANSWER'), array(500, '<html>', 'later', 'NO_ANSWER'), array(429, '{"success":false}', 'later', 'TOO_MANY'), array(401, '{"success":false,"error_code":"INVALID_KEY"}', 'account', 'INVALID_KEY'),
	array(402, '{"success":false,"error_code":"MONTHLY_LIMIT"}', 'account', 'MONTHLY_LIMIT'), array(403, '{"success":false,"error_code":"NOT_IN_PLAN"}', 'account', 'NOT_IN_PLAN'), array(202, '{"success":false,"error_code":"UNCERTAIN"}', 'uncertain', 'UNCERTAIN'),
	array(422, '{"success":false,"error_code":"BAD_PHONE","message_en":"The number is wrong."}', 'refused', 'BAD_PHONE'), array(409, '{"success":false,"error_code":"TEMPLATE_NOT_APPROVED","template_status":"PENDING"}', 'later', 'TEMPLATE_NOT_APPROVED'),
	array(409, '{"success":false,"error_code":"TEMPLATE_NOT_APPROVED","template_status":"REJECTED"}', 'refused', 'TEMPLATE_NOT_APPROVED'), array(409, '{"success":false,"error_code":"OPTED_OUT"}', 'refused', 'OPTED_OUT'),
) as $c) {
	ArabyBotApi::$transport = function () use ($c) {
		return array($c[0], $c[1]);
	};
	$kind = $reason = '';
	try {
		(new ArabyBotApi('abk_x'))->send('201001234567', 'a', 'en', array('x'), 'r');
	} catch (ArabyBotApiException $e) {
		$kind = $e->kind;
		$reason = $e->reason;
	}
	$is('answer '.$c[0].' '.$c[1], array($c[2], $c[3]), array($kind, $reason));
}

// The ready texts: numbered values in order, none at the start or the end, the same number in the three languages.
foreach (ArabyBotEvents::ALL as $event => $about) {
	foreach (array('ar', 'fr', 'en') as $side) {
		preg_match_all('/\{\{(\d)\}\}/', $about[$side], $m);
		$is($event.' '.$side, range(1, count($about['fields'])), array_map('intval', $m[1]));
		$is($event.' '.$side.' ends in words', 0, preg_match('/^\{\{|\}\}\W*$/u', $about[$side]));
	}
}

// Every word of the three languages, and every word the code asks for.
$words = array();
foreach (array('en_US', 'fr_FR', 'ar_SA') as $l) {
	preg_match_all('/^([A-Za-z0-9_]+)=(.+)$/m', file_get_contents($base.'/langs/'.$l.'/arabybotwhatsapp.lang'), $m);
	$words[$l] = array_combine($m[1], $m[2]);
}
$is('French has every text', array(), array_keys(array_diff_key($words['en_US'], $words['fr_FR'])));
$is('Arabic has every text', array(), array_keys(array_diff_key($words['en_US'], $words['ar_SA'])));
foreach ($words['en_US'] as $k => $v) {
	$is('places in '.$k, array(substr_count($v, '%s'), substr_count($v, '%s')), array(substr_count($words['fr_FR'][$k], '%s'), substr_count($words['ar_SA'][$k], '%s')));
}
$asked = array();
foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base, FilesystemIterator::SKIP_DOTS)) as $f) {
	if ($f->getExtension() === 'php') {
		preg_match_all('/\'(ArabyBot(?!Event_|When_|Field_|Status_)[A-Z][A-Za-z]+)\'/', file_get_contents($f->getPathname()), $m);
		$asked = array_merge($asked, $m[1]);
	}
}
foreach (array_keys(ArabyBotEvents::ALL) as $event) {
	array_push($asked, 'ArabyBotEvent_'.$event, 'ArabyBotWhen_'.$event);
}
foreach (array_keys(ArabyBotEvents::FIELDS) as $field) {
	$asked[] = 'ArabyBotField_'.$field;
}
$is('no missing text', array(), array_values(array_diff(array_unique($asked), array_keys($words['en_US']), array('ArabyBotMessage', 'ArabyBotWhatsApp', 'ArabyBotWhatsAppTriggers'))));

echo $bad ? $bad.' of '.$count." failed\n" : $count." passed\n";
exit($bad ? 1 : 0);
