<?php
// the reading alone, in old PHP versions and with Alpine's iconv
require __DIR__ . "/ns.php";
require __DIR__ . '/garbled-text.php';
$n = 0; $bad = 0; $P = new AdminerGarbledText; $O = new AdminerGarbledText('windows-1256');
foreach (explode("\n", shell_exec(PHP_BINARY . ' ' . escapeshellarg(__DIR__ . '/data.php') . ' sqlite')) as $l) {
	if (!preg_match("~^INSERT INTO (\\w+) .*? VALUES \\('((?:[^']|'')*)', '((?:[^']|'')*)', '((?:[^']|'')*)'\\);$~", $l, $m)) continue;
	list($stored, $want) = array(str_replace("''", "'", $m[3]), str_replace("''", "'", $m[4])); $r = $m[1] == 'posts' ? $O->read($stored) : $P->read($stored); $got = $r ? $r[0] : $stored; $n++;
	if ($got !== $want && !preg_match('~^(Half|Serialized)~', str_replace("''", "'", $m[2]))) { $bad++; echo "$m[2]: $got\n"; }
}
echo PHP_VERSION, " ", ICONV_IMPL, ": $n texts, $bad wrong\n";
