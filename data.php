<?php
// php data.php mysql|pgsql|sqlite  -> SQL that makes the test table; the garbled values are made here, byte by byte
function t($cs) { $t = array(); for ($i = 128; $i < 256; $i++) { $c = @iconv($cs, 'UTF-8', chr($i)); $t[chr($i)] = ($c === false || $c === '') ? chr(0xC0 | $i >> 6) . chr(0x80 | $i & 63) : $c; } return $t; }
function g($s, $cs = 'windows-1252') { return strtr($s, t($cs)); }
$old = function ($s, $cs) { return g(iconv('UTF-8', $cs, $s)); };
$rows = array(
	array('Damaged, Arabic', g('سارة'), 'سارة'), array('Damaged, French', g('José'), 'José'), array('Damaged, Czech', g('Příliš žluťoučký kůň'), 'Příliš žluťoučký kůň'),
	array('Damaged, Russian', g('Привет, мир'), 'Привет, мир'), array('Damaged, Greek', g('Καλημέρα'), 'Καλημέρα'), array('Damaged, Chinese', g('你好，世界'), '你好，世界'),
	array('Damaged twice', g(g('مرحبا')), 'مرحبا'), array('Damaged, long', g(str_repeat('هذا نص طويل ', 20)), str_repeat('هذا نص طويل ', 20)),
	array('Good, Arabic', 'سارة', 'سارة'), array('Good, French', 'Café résumé', 'Café résumé'), array('Good, sign', 'Ø 40 mm', 'Ø 40 mm'), array('Good, English', 'Sara', 'Sara'),
	array('Good, capitals', '« CAFÉ »', '« CAFÉ »'), array('Half and half', 'سارة ' . g('سارة'), $argv[1] == 'mysql' ? 'سارة ' . g('سارة') : 'سارة سارة'), array('Lost', '????', '????'), array('Empty', '', ''), array('Serialized', 'a:1:{s:4:"name";s:16:"' . g('سارة') . '";}', 'a:1:{s:4:"name";s:16:"' . g('سارة') . '";}'),
	array('Two lines', g("سطر أول\nسطر ثان"), "سطر أول\nسطر ثان"), array('Hard space', g("10\xC2\xA0000\xC2\xA0€"), "10\xC2\xA0000\xC2\xA0€"), array('Invoice', g('فاتورة رقم ١٥ لِحُسام'), 'فاتورة رقم ١٥ لِحُسام'),
	array("Quote's", g("L'été d'\"Ève\""), "L'été d'\"Ève\""),
);
$db = $argv[1]; $q = function ($s) use ($db) { return "'" . ($db == 'mysql' ? strtr($s, array("\\" => "\\\\", "'" => "''")) : str_replace("'", "''", $s)) . "'"; };
$auto = array('mysql' => 'int NOT NULL AUTO_INCREMENT PRIMARY KEY', 'pgsql' => 'serial PRIMARY KEY', 'sqlite' => 'integer PRIMARY KEY AUTOINCREMENT'); $tail = $db == 'mysql' ? ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci' : '';
echo "CREATE TABLE customers (id $auto[$db], kind varchar(40) NOT NULL, name varchar(600)" . ", want varchar(600) NOT NULL)$tail;\n";
foreach ($rows as $r) echo "INSERT INTO customers (kind, name, want) VALUES (" . implode(', ', array_map($q, $r)) . ");\n";
// other mistakes: Windows-1256, Windows-1250 and Windows-1251 instead of 1252, and texts from before UTF-8
echo "CREATE TABLE other (id $auto[$db], kind varchar(40) NOT NULL, name varchar(200), want varchar(200) NOT NULL)$tail;\n";
foreach (array(array('Windows-1256', g('السلام عليكم يا سيدتي', 'windows-1256'), 'السلام عليكم يا سيدتي'), array('Windows-1250', g('Dobrý den, přátelé', 'windows-1250'), 'Dobrý den, přátelé'), array('Windows-1251', g('Добрый день', 'windows-1251'), 'Добрый день'), array('Good', 'Dobrý den', 'Dobrý den')) as $r) echo "INSERT INTO other (kind, name, want) VALUES (" . implode(', ', array_map($q, $r)) . ");\n";
echo "CREATE TABLE posts (id $auto[$db], kind varchar(40) NOT NULL, name varchar(200), want varchar(200) NOT NULL)$tail;\n";
foreach (array(array('Old Arabic', $old('السلام عليكم', 'windows-1256'), 'السلام عليكم'), array('Old Arabic', $old('منتدى الكتب', 'windows-1256'), 'منتدى الكتب'), array('Good, Arabic', 'سارة', 'سارة'), array('Good, French', 'déjà vu', 'déjà vu')) as $r) echo "INSERT INTO posts (kind, name, want) VALUES (" . implode(', ', array_map($q, $r)) . ");\n";
if ($db == 'mysql') { // UTF-8 bytes in a column labelled latin1
	echo "CREATE TABLE labelled (id int NOT NULL AUTO_INCREMENT PRIMARY KEY, name varchar(200) CHARACTER SET latin1 COLLATE latin1_swedish_ci);\n";
	echo "INSERT INTO labelled (name) VALUES (CONVERT(CAST(" . $q('سارة') . " AS BINARY) USING latin1));\n";
}

// a small shop for the pictures
echo "CREATE TABLE clients (id $auto[$db], name varchar(120), city varchar(80), since date)$tail;\n";
foreach (array(array(g('سارة محمود'), g('القاهرة'), '2014-03-02'), array(g('José Muñoz'), g('Málaga'), '2014-05-19'), array('Emma Brown', 'London', '2015-01-30'), array(g('Jiří Dvořák'), g('Plzeň'), '2015-08-11'), array(g('Наталья Орлова'), g('Казань'), '2016-02-24'), array('Léa Girard', 'Besançon', '2019-10-07'), array('يوسف حداد', 'بيروت', '2021-06-15')) as $r) echo "INSERT INTO clients (name, city, since) VALUES (" . implode(', ', array_map($q, $r)) . ");\n";
