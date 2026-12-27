<?php

/**
 * php tests/run.php
 *
 * examples.json holds one mobile number of every country, from Google's libphonenumber (Apache License 2.0).
 */

declare(strict_types=1);

use ArabyBot\Webtrees\WhatsApp\PhoneBook;

require __DIR__ . '/../src/PhoneBook.php';

$root    = dirname(__DIR__);
$regions = json_decode((string) file_get_contents($root . '/resources/data/regions.json'), true, 16, JSON_THROW_ON_ERROR);
$book    = new PhoneBook($root . '/resources/data/regions.json');
$checks  = 0;
$wrong   = 0;

$same = static function (mixed $expected, mixed $actual, string $what) use (&$checks, &$wrong): void {
    $checks++;

    if ($expected !== $actual) {
        $wrong++;
        echo 'WRONG ', $what, ': expected ', var_export($expected, true), ', got ', var_export($actual, true), PHP_EOL;
    }
};

// One number, the ways people write it
foreach (['01001234567', '0100 123 4567', '0100-123-4567', '(0100) 123.4567', '+20 100 123 4567', '0020 100 123 4567', '201001234567', '1001234567', '٠١٠٠١٢٣٤٥٦٧', '۰۱۰۰۱۲۳۴۵۶۷', '+20 (0)100 123 4567', "\u{202A}+20 100 123 4567\u{202C}", "0100\u{2013}123\u{2013}4567", ' 01001234567 '] as $text) {
    $same('201001234567', $book->whatsapp($text, 'EG'), $text);
}

// A number from abroad keeps its own country
$same('966501234567', $book->whatsapp('+966 50 123 4567', 'EG'), 'Saudi number in an Egyptian tree');
$same('971501234567', $book->whatsapp('00971501234567', 'EG'), 'Emirati number in an Egyptian tree');
$same('201001234567', $book->whatsapp('011 20 100 123 4567', 'US'), 'dialled from the United States');

// No link where WhatsApp cannot answer
$same(null, $book->whatsapp('01001234567'), 'country not known');
$same(null, $book->whatsapp('02 2735 1234', 'EG'), 'land line in Cairo');
$same(null, $book->whatsapp('0100123456', 'EG'), 'one digit short');
$same(null, $book->whatsapp('call Ali', 'EG'), 'words');
$same(null, $book->whatsapp('01001234567 / 01101234567', 'EG'), 'two numbers in one field');
$same(null, $book->whatsapp('', 'EG'), 'empty');
$same(null, $book->whatsapp('+999 123 456 789', 'EG'), 'no such country code');
$same(null, $book->whatsapp('01001234567', 'XX'), 'no such country');

// Every country of the world, with + and as written at home
foreach (json_decode((string) file_get_contents(__DIR__ . '/examples.json'), true, 16, JSON_THROW_ON_ERROR) as $id => $kinds) {
    if (isset($kinds['mobile'])) {
        $whole = $regions[$id]['code'] . $kinds['mobile'];
        $same($whole, $book->whatsapp('+' . $whole), $id . ' with +');
        $same($whole, $book->whatsapp('00' . $whole), $id . ' with 00');
        $same($whole, $book->whatsapp($kinds['mobile'], $id), $id . ' at home');
    }
}

// Every language has every text, and keeps its places
$texts = [];

foreach (glob($root . '/resources/lang/*.php') ?: [] as $file) {
    $texts[basename($file, '.php')] = require $file;
}

$sources = implode('', array_map(file_get_contents(...), [...glob($root . '/src/*.php') ?: [], ...glob($root . '/resources/views/*.phtml') ?: []]));

foreach ($texts as $language => $rows) {
    $same(array_keys(reset($texts)), array_keys($rows), $language . ' has the same texts');

    foreach ($rows as $english => $translation) {
        $same(substr_count($english, '%s'), substr_count($translation, '%s'), $language . ': ' . $english);
        $same(true, str_contains($sources, $english), 'used: ' . $english);
    }
}

$same('مصر +20', $book->countries('ar')['EG'], 'Arabic country name');
$same('Égypte +20', $book->countries('fr-CA')['EG'], 'French country name');
$same('Egypt +20', $book->countries('de')['EG'], 'English country name');

echo $checks, ' checks, ', $wrong, ' wrong', PHP_EOL;
exit($wrong === 0 ? 0 : 1);
