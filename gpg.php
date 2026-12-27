<?php
declare(strict_types=1);

/**
 * Runs gpg without a shell and returns [exit code, status lines, error text].
 * $in and $out are open files, or null for "nothing".
 */
function gpg(array $args, string $home, $in = null, $out = null): array
{
    $in ??= fopen('/dev/null', 'r');
    $out ??= fopen('/dev/null', 'w');
    $err = tmpfile();
    $status = tmpfile();
    $cmd = ['gpg', '--homedir', $home, '--batch', '--no-tty', '--status-fd', '3', ...$args];
    $p = proc_open($cmd, [0 => $in, 1 => $out, 2 => $err, 3 => $status], $pipes);
    if (!is_resource($p)) {
        throw new RuntimeException('gpg could not be started');
    }
    $code = proc_close($p);
    rewind($err);
    rewind($status);
    return [$code, explode("\n", trim(stream_get_contents($status))), trim(stream_get_contents($err))];
}

/** Encrypts $source to one key. The server needs only that key's public half. */
function gpg_encrypt_file(string $source, string $target, string $fingerprint, string $home): void
{
    $in = fopen($source, 'rb');
    $out = fopen("$target.part", 'wb');
    chmod("$target.part", 0600);
    [$code, , $error] = gpg(['--trust-model', 'always', '--recipient', $fingerprint, '--encrypt'], $home, $in, $out);
    fclose($out);
    if ($code !== 0) {
        unlink("$target.part");
        throw new RuntimeException("gpg: $error");
    }
    rename("$target.part", $target);
}

/** The same for a text, a form for example. It is written to no unencrypted file. */
function gpg_encrypt_text(string $text, string $fingerprint, string $home): string
{
    $cmd = ['gpg', '--homedir', $home, '--batch', '--no-tty', '--armor',
        '--trust-model', 'always', '--recipient', $fingerprint, '--encrypt'];
    $out = tmpfile();
    $err = tmpfile();
    $p = proc_open($cmd, [0 => ['pipe', 'r'], 1 => $out, 2 => $err], $pipes);
    if (!is_resource($p)) {
        throw new RuntimeException('gpg could not be started');
    }
    fwrite($pipes[0], $text);
    fclose($pipes[0]);
    $code = proc_close($p);
    rewind($out);
    rewind($err);
    if ($code !== 0) {
        throw new RuntimeException('gpg: ' . trim(stream_get_contents($err)));
    }
    return stream_get_contents($out);
}

/** True only if $signature is valid AND was made by the key you expect. */
function gpg_signed_by(string $file, string $signature, string $fingerprint, string $home): bool
{
    [$code, $status] = gpg(['--verify', $signature, $file], $home);
    if ($code !== 0) {
        return false;
    }
    foreach ($status as $line) {
        $f = explode(' ', $line);
        // [GNUPG:] VALIDSIG <key that signed> ... <its primary key>
        if (($f[1] ?? '') === 'VALIDSIG' && in_array($fingerprint, [$f[2], end($f)], true)) {
            return true;
        }
    }
    return false;
}
