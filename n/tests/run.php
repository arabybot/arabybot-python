<?php

/** php tests/run.php */

declare(strict_types=1);

use ArabyHost\Webtrees\Nasab\Lineage;

require __DIR__ . '/../src/Lineage.php';

$root   = dirname(__DIR__);
$checks = 0;
$wrong  = 0;

$same = static function (mixed $expected, mixed $actual, string $what) use (&$checks, &$wrong): void {
    $checks++;

    if ($expected !== $actual) {
        $wrong++;
        echo 'WRONG ', $what, ': expected ', var_export($expected, true), ', got ', var_export($actual, true), PHP_EOL;
    }
};

// person, father, the person's own name
foreach ([
    ['حسن', 'محمود', 'حسن'],
    ['حسن محمود', 'محمود', 'حسن'],
    ['حسن محمود علي', 'محمود علي', 'حسن'],
    ['حسن محمود', 'محمود علي إبراهيم', 'حسن'],
    ['حسن محمود علي', 'محمود', 'حسن'],
    ['حسن بن محمود', 'محمود', 'حسن'],
    ['حسن بن محمود بن علي', 'محمود علي', 'حسن'],
    ['زينب بنت محمود', 'محمود', 'زينب'],
    // One name in two spellings
    ['منى إبراهيم', 'ابراهيم', 'منى'],
    ['علي أحمد', 'اَحْمَد', 'علي'],
    ['سارة مصطفي', 'مصطفى', 'سارة'],
    // Names of two words stay whole
    ['عبد الرحمن', 'محمود', 'عبد الرحمن'],
    ['عبد الرحمن محمود', 'محمود', 'عبد الرحمن'],
    ['محمد علي', 'حسن', 'محمد علي'],
    ['نور الهدى عبد الله', 'عبد الله', 'نور الهدى'],
    // A son who carries his father's name
    ['محمد محمد', 'محمد', 'محمد'],
    ['محمد', 'محمد', 'محمد'],
    // The father is not in the tree
    ['محمود حسن', null, 'محمود حسن'],
    ['', 'محمود', ''],
    ['  حسن   محمود ', 'محمود', 'حسن'],
    // Latin letters
    ['Hassan Mahmoud', 'Mahmoud', 'Hassan'],
    ['Hassan ben mahmoud', 'Mahmoud', 'Hassan'],
    ['Mary Ann', 'John', 'Mary Ann'],
] as [$given, $father, $own]) {
    $same($own, Lineage::ownName($given, $father), $given . ' under ' . ($father ?? 'nobody'));
}

$line = static fn (string $sex, string ...$names): array => array_map(static fn (string $name, int $place): array => ['name' => $name, 'sex' => $place === 0 ? $sex : 'M'], $names, array_keys($names));

$same('محمود بن حسن بن علي السلحدار', Lineage::write($line('M', 'محمود', 'حسن', 'علي'), 'السلحدار', 'bin'), 'son');
$same('زينب بنت حسن بن علي السلحدار', Lineage::write($line('F', 'زينب', 'حسن', 'علي'), 'السلحدار', 'bin'), 'daughter');
$same('زينب بنت حسن بن علي', Lineage::write($line('F', 'زينب', 'حسن', 'علي'), '', 'bin'), 'no family name');
$same('Zainab bint Hassan bin Ali Al-Silahdar', Lineage::write($line('F', 'Zainab', 'Hassan', 'Ali'), 'Al-Silahdar', 'bin'), 'Latin letters');
$same('Zineb bent Hassan ben Ali', Lineage::write($line('F', 'Zineb', 'Hassan', 'Ali'), '', 'ben'), 'as in Morocco, Algeria and Tunisia');
$same('Mariem mint Ahmed ould Sidi', Lineage::write($line('F', 'Mariem', 'Ahmed', 'Sidi'), '', 'ould'), 'as in Mauritania');
$same('Ali bin Omar', Lineage::write($line('U', 'Ali', 'Omar'), '', 'nothing like this'), 'unknown spelling');
$same('محمود', Lineage::write($line('M', 'محمود'), '', 'bin'), 'one name');
$same('', Lineage::write([], 'x', 'bin'), 'nobody');

// Every language has every text, and every text is used
$texts = [];

foreach (glob($root . '/resources/lang/*.php') ?: [] as $file) {
    $texts[basename($file, '.php')] = require $file;
}

$sources = implode('', array_map(file_get_contents(...), [...glob($root . '/src/*.php') ?: [], ...glob($root . '/resources/views/*.phtml') ?: []]));

foreach ($texts as $language => $rows) {
    $same(array_keys(reset($texts)), array_keys($rows), $language . ' has the same texts');

    foreach (array_keys($rows) as $english) {
        $same(true, str_contains($sources, $english), 'used: ' . $english);
    }
}

echo $checks, ' checks, ', $wrong, ' wrong', PHP_EOL;
exit($wrong === 0 ? 0 : 1);
