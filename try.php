<?php
require __DIR__ . '/gpg.php';
[$self, $home, $fpr, $dir] = $argv;
$n = 0; $bad = 0;
function ok(string $what, bool $is) { global $n, $bad; $n++; if (!$is) $bad++; echo ($is ? 'ok   ' : 'FAIL ') . $what . "\n"; }
function err(callable $f): string { try { $f(); return ''; } catch (Throwable $e) { return $e->getMessage(); } }
file_put_contents("$dir/big.bin", random_bytes(1 << 20)); for ($i = 0; $i < 30; $i++) file_put_contents("$dir/big.bin", random_bytes(1 << 20), FILE_APPEND);
gpg_encrypt_file("$dir/big.bin", "$dir/big.bin.gpg", $fpr, $home);
ok('file encrypted, 31 MB', filesize("$dir/big.bin.gpg") > 31 * (1 << 20)); ok('mode 600', (fileperms("$dir/big.bin.gpg") & 0777) === 0600);
file_put_contents("$dir/text.asc", gpg_encrypt_text("سطر عربي\nand a second line\n" . str_repeat('x', 300000), $fpr, $home)); ok('text encrypted', str_starts_with(file_get_contents("$dir/text.asc"), '-----BEGIN PGP MESSAGE-----'));
echo 'unknown key   : ' . err(fn () => gpg_encrypt_file("$dir/big.bin", "$dir/no.gpg", str_repeat('A', 40), $home)) . "\n"; ok('no half file left', !file_exists("$dir/no.gpg") && !file_exists("$dir/no.gpg.part"));
