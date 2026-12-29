<?php
// Quick checks without a shop: php test/unit.php
define('ABWA_TEST', 1);
foreach (['Api', 'Phone', 'Shop'] as $f) {
    require __DIR__ . '/../arabybotwhatsapp/src/' . $f . '.php';
}

use ArabyBot\PrestaShop\Api;
use ArabyBot\PrestaShop\ApiError;
use ArabyBot\PrestaShop\Phone;
use ArabyBot\PrestaShop\Shop;

$bad = 0;
$n = 0;
$same = function ($what, $got, $want) use (&$bad, &$n) {
    ++$n;
    if ($got !== $want) {
        ++$bad;
        echo "not ok: $what: " . var_export($got, true) . ' in place of ' . var_export($want, true) . "\n";
    }
};

foreach ([
    ['06 12 34 56 78', 'FR', '33612345678'], ['+33 (0)6 12 34 56 78', 'MA', '33612345678'], ['0612345678', 'MA', '212612345678'], ['0550 12 34 56', 'DZ', '213550123456'], ['20 123 456', 'TN', '21620123456'], ['0033612345678', 'MA', '33612345678'],
    ['0100 123 4567', 'EG', '201001234567'], ['٠١٠٠١٢٣٤٥٦٧', 'EG', '201001234567'], ['0551234567', 'SA', '966551234567'], ['0470 12 34 56', 'BE', '32470123456'], ['347 123 4567', 'IT', '393471234567'], ['612 34 56 78', 'ES', '34612345678'], ['123', 'FR', ''], ['', 'FR', ''], ['no phone', '', ''], [null, 'FR', ''],
] as $c) {
    $same('phone ' . $c[0] . ' in ' . $c[1], Phone::of($c[0], $c[1]), $c[2]);
}
$same('tags and lines', Shop::plain("Mug <b>778</b>\r\n1234&nbsp; & more"), 'Mug 778 1234 & more');
$same('narrow space of French prices', Shop::plain("1\u{202F}200,00\u{00A0}€"), '1 200,00 €');
$same('long', mb_strlen(Shop::plain(str_repeat('م', 500), 100)), 100);
$same('nothing', Shop::plain(null), '');
$same('places by number', Shop::fill(['customer', 'tracking'], null, ['customer' => 'منى', 'tracking' => '']), ['منى', '-']);
$same('places by name', Shop::fill(['customer', 'number'], ['name', 'order_no'], ['customer' => 'Mona', 'number' => '7']), ['name' => 'Mona', 'order_no' => '7']);

// What ArabyBot answers, and what the module makes of it
$answers = [
    [503, '{"success":false,"message_en":"Busy"}', ApiError::LATER], [429, '{}', ApiError::LATER], [0, '', ApiError::LATER], [200, '<html>', ApiError::LATER], [202, '{"success":false}', ApiError::UNCERTAIN],
    [401, '{"success":false,"error_code":"INVALID_KEY"}', ApiError::ACCOUNT], [402, '{"success":false}', ApiError::ACCOUNT], [403, '{"success":false,"error_code":"NOT_IN_PLAN"}', ApiError::ACCOUNT],
    [422, '{"success":false,"error_code":"BAD_PHONE"}', ApiError::REFUSED], [409, '{"success":false,"error_code":"TEMPLATE_NOT_APPROVED","template_status":"PENDING"}', ApiError::LATER], [409, '{"success":false,"error_code":"TEMPLATE_NOT_APPROVED","template_status":"REJECTED"}', ApiError::REFUSED],
];
foreach ($answers as $a) {
    Api::$transport = function () use ($a) { return [$a[0], $a[1]]; };
    try {
        (new Api('abk_x'))->send('33612345678', 't', 'fr', ['a'], 'r');
        $got = 'sent';
    } catch (ApiError $e) {
        $got = $e->kind;
    }
    $same('answer ' . $a[0] . ' ' . substr($a[1], 0, 60), $got, $a[2]);
}
Api::$transport = function ($method, $path, $body) use (&$asked) {
    $asked = [$method, $path, $body];

    return [200, '{"success":true}'];
};
(new Api('abk_x', '+33 6'))->send('33612345678', 't', 'fr', ['a'], 'r');
$same('what is sent', $asked, ['POST', '/messages/template', ['to' => '33612345678', 'template' => 't', 'language' => 'fr', 'variables' => ['a'], 'reference' => 'r', 'from' => '336']]);

// The three languages say the same things, and each ready text has as many places as its message
$shape = function ($a) use (&$shape) {
    $s = [];
    foreach ($a as $k => $v) {
        $s[$k] = is_array($v) ? $shape($v) : 1;
    }
    ksort($s);

    return $s;
};
$en = Shop::text('en');
foreach (['ar', 'fr', 'AR'] as $l) {
    $same('texts of ' . $l, $shape(Shop::text($l)), $shape($en));
    $same($l . ' is not English', Shop::text($l)['save'] !== $en['save'], true);
}
$same('another language reads English', Shop::text('de')['save'], 'Save');
foreach (['ar', 'en', 'fr'] as $l) {
    $t = Shop::text($l);
    foreach (Shop::MESSAGES as $kind => $fields) {
        preg_match_all('/\{\{(\d)\}\}/', $t['ready'][$kind][1], $m);
        $same("$l $kind places", $m[1], array_map('strval', range(1, count($fields))));
        $same("$l $kind name", $t['ready'][$kind][0], $en['ready'][$kind][0]);
        $same("$l $kind does not begin or end with a place", (bool) preg_match('/^\{\{|\}\}[.!،]?$/u', $t['ready'][$kind][1]), false);
        $same("$l $kind has a title", isset($t['kinds'][$kind][1]), true);
    }
    foreach (Shop::FIELDS as $f) {
        $same("$l field $f", isset($t['fields'][$f], $t['samples'][$f]), true);
    }
    $same("$l has no field that is not used", array_values(array_diff(array_keys($t['fields']), Shop::FIELDS)), []);
}
// What the page uses is there
preg_match_all('/\bT\.([a-zA-Z]+)/', file_get_contents(__DIR__ . '/../arabybotwhatsapp/views/js/settings.js'), $m);
foreach (array_unique($m[1]) as $k) {
    $same('text ' . $k, isset($en[$k]), true);
}
foreach (['badKey', 'needsTemplate', 'needsSame', 'needsOwner', 'broken'] as $k) {
    $same('error ' . $k, isset($en[$k]), true);
}
// PrestaShop wants an index.php in every folder of a module
$dirs = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__ . '/../arabybotwhatsapp', FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
foreach ($dirs as $d) {
    if ($d->isDir()) {
        $same('index.php in ' . $d->getFilename(), is_file($d->getPathname() . '/index.php'), true);
    }
}
echo $bad ? "$bad of $n failed\n" : "$n checks passed\n";
exit($bad ? 1 : 0);
