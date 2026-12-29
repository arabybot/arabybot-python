<?php
// Quick checks without a store: php test/unit.php (after build.sh)
require __DIR__.'/../dist/4/system/library/arabybot_whatsapp/arabybot_whatsapp.php';

use ArabyBot\OpenCart\Phone;
use ArabyBot\OpenCart\Shop;

$bad = 0; $n = 0;
$same = function ($what, $got, $want) use (&$bad, &$n) { $n++; if ($got !== $want) { $bad++; echo "not ok: $what: ".var_export($got, true).' in place of '.var_export($want, true)."\n"; } };

foreach (array(
	array('0100 123 4567', 'EG', '201001234567'), array('+20 100 123 4567', 'SA', '201001234567'), array('00201001234567', 'EG', '201001234567'), array('٠١٠٠١٢٣٤٥٦٧', 'EG', '201001234567'), array('0551234567', 'SA', '966551234567'), array('551234567', 'SA', '966551234567'),
	array('+966 (0)55 123 4567', 'EG', '966551234567'), array('0612345678', 'MA', '212612345678'), array('0501234567', 'AE', '971501234567'), array('50012345', 'KW', '96550012345'), array('123', 'EG', ''), array('', 'EG', ''), array('no phone', '', ''),
) as $c) {
	$same('phone '.$c[0].' in '.$c[1], Phone::of($c[0], $c[1]), $c[2]);
}
$same('tags and lines', Shop::plain("Tracking <b>778</b>\r\n1234&nbsp; &amp;amp; more"), 'Tracking 778 1234 & more');
$same('a script', Shop::plain('&lt;script&gt;alert(1)&lt;/script&gt;Hi'), 'alert(1)Hi');
$same('long', mb_strlen(Shop::plain(str_repeat('م', 500), 100)), 100);
$same('nothing', Shop::plain(null), '');
$same('places by number', Shop::fill(array('customer', 'note'), null, array('customer' => 'منى', 'note' => '')), array('منى', '-'));
$same('places by name', Shop::fill(array('customer', 'number'), array('name', 'order_no'), array('customer' => 'Mona', 'number' => '7')), array('name' => 'Mona', 'order_no' => '7'));

// The three languages say the same things, and each ready text has as many places as its message
$shape = function ($a) use (&$shape) { $s = array(); foreach ($a as $k => $v) { $s[$k] = is_array($v) ? $shape($v) : 1; } ksort($s); return $s; };
$en = Shop::text('en-gb');
foreach (array('ar', 'ar-eg', 'fr-fr') as $l) {
	$same('texts of '.$l, $shape(Shop::text($l)), $shape($en));
	$same($l.' is not English', Shop::text($l)['save'] !== $en['save'], true);
}
$same('another language reads English', Shop::text('de-de')['save'], 'Save');
foreach (array('ar', 'en', 'fr') as $l) {
	$t = Shop::text($l);
	foreach (Shop::MESSAGES as $kind => $fields) {
		preg_match_all('/\{\{(\d)\}\}/', $t['ready'][$kind][1], $m);
		$same("$l $kind places", $m[1], array_map('strval', range(1, count($fields))));
		$same("$l $kind name", $t['ready'][$kind][0], $en['ready'][$kind][0]);
		$same("$l $kind does not begin or end with a place", (bool) preg_match('/^\{\{|\}\}[.!،]?$/u', $t['ready'][$kind][1]), false);
	}
	foreach (Shop::FIELDS as $f) {
		$same("$l field $f", isset($t['fields'][$f], $t['samples'][$f]), true);
	}
}
// What the page uses is there
preg_match_all('/\bT\.([a-zA-Z]+)/', file_get_contents(__DIR__.'/../src/page.twig'), $m);
foreach (array_unique($m[1]) as $k) {
	$same('text '.$k, isset($en[$k]), true);
}
foreach (array('ar', 'en', 'fr') as $l) {
	$keys = array(); $depth = 0; $last = '';
	foreach (token_get_all(file_get_contents(__DIR__.'/../src/text/'.$l.'.php')) as $t) { $depth += $t === '(' ? 1 : ($t === ')' ? -1 : 0); if ($depth === 1 && is_array($t) && $t[0] === T_CONSTANT_ENCAPSED_STRING) { $last = $t[1]; } elseif ($depth === 1 && is_array($t) && $t[0] === T_DOUBLE_ARROW) { $keys[] = $last; } }
	$same("no word twice in $l", array_values(array_diff_assoc($keys, array_unique($keys))), array());
}
foreach (array('badKey', 'needsTemplate', 'needsSame', 'needsOwner', 'noRight') as $k) {
	$same('error '.$k, isset($en[$k]), true);
}
echo $bad ? "$bad of $n failed\n" : "$n checks passed\n";
exit($bad ? 1 : 0);
