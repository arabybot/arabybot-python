<?php
// php tests/run.php : starts the form and a stand-in for Akismet and ArabyBot on this machine, and goes through everything a visitor and an owner do.
error_reporting(E_ALL);
$root = dirname(__DIR__);
$work = sys_get_temp_dir() . '/contact-form-test-' . bin2hex(random_bytes(4));
mkdir("$work/public", 0700, true);
mkdir("$work/contact-form", 0700, true);
foreach (['contact-form/lib.php', 'contact-form/cli.php', 'public/contact.php', 'public/messages.php'] as $f) {
    copy("$root/$f", "$work/$f");
}
$port = random_int(20000, 50000);
$api = "http://127.0.0.1:" . ($port + 1);
$log = "$work/api.log";
touch($log);
$settings = static function (array $more = []) use ($work, $port, $api): void {
    $c = $more + [
        'site' => "http://127.0.0.1:$port", 'form_url' => "http://127.0.0.1:$port/contact.html", 'language' => 'en', 'text_fields' => ['phone', 'Where did you hear?'], 'choice_fields' => ['subject'],
        'per_visitor_per_hour' => 1000, 'whatsapp_key' => 'abk_test', 'whatsapp_to' => ['+20 100 123 4567'], 'password_hash' => password_hash('correct horse', PASSWORD_BCRYPT, ['cost' => 4]),
        'akismet_url' => $api, 'whatsapp_url' => $api,
    ];
    file_put_contents("$work/contact-form/config.php", '<?php return ' . var_export($c, true) . ';');
    if (function_exists('opcache_invalidate')) {
        opcache_invalidate("$work/contact-form/config.php", true);
    }
};
$settings();
$start = static function (int $port, array $tail, array $env) use ($work) {
    return proc_open(array_merge([PHP_BINARY, '-d', 'opcache.enable=0', '-d', 'error_log=' . $work . '/php.log', '-d', 'log_errors=1', '-S', "127.0.0.1:$port"], $tail), [1 => ['file', "$work/server.log", 'a'], 2 => ['file', "$work/server.log", 'a']], $pipes, null, $env + getenv());
};
$servers = [$start($port, ['-t', "$work/public"], ['PHP_CLI_SERVER_WORKERS' => '4']), $start($port + 1, [__DIR__ . '/api.php'], ['STANDIN_LOG' => $log, 'PHP_CLI_SERVER_WORKERS' => '4'])];
register_shutdown_function(static function () use ($servers): void {
    foreach ($servers as $s) {
        proc_terminate($s);
    }
});
for ($i = 0; $i < 50 && (!@fsockopen('127.0.0.1', $port) || !@fsockopen('127.0.0.1', $port + 1)); $i++) {
    usleep(100000);
}

$bad = 0;
$is = static function (string $what, $got, $want) use (&$bad): void {
    $ok = $got === $want;
    $bad += $ok ? 0 : 1;
    echo $ok ? 'ok    ' : 'WRONG ', $what, $ok ? '' : ': ' . json_encode($got, JSON_UNESCAPED_UNICODE) . ' instead of ' . json_encode($want, JSON_UNESCAPED_UNICODE), "\n";
};
$http = static function (string $method, string $url, array $post = [], array $headers = [], string $jar = '') use ($port): array {
    $c = curl_init("http://127.0.0.1:$port$url");
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_HTTPHEADER => $headers, CURLOPT_USERAGENT => 'Mozilla/5.0 (test)', CURLOPT_TIMEOUT => 60]);
    if ($method === 'POST') {
        curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($post)]);
    }
    if ($jar !== '') {
        curl_setopt_array($c, [CURLOPT_COOKIEJAR => $jar, CURLOPT_COOKIEFILE => $jar]);
    }
    $r = (string) curl_exec($c);
    $n = (int) curl_getinfo($c, CURLINFO_HEADER_SIZE);
    $s = (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    unset($c);
    return [$s, substr($r, $n), substr($r, 0, $n)];
};
$calls = static function (string $path = '') use ($log): array {
    $out = [];
    foreach (file($log, FILE_IGNORE_NEW_LINES) as $l) {
        $j = json_decode($l, true);
        if ($path === '' || $j['path'] === $path) {
            $out[] = $j;
        }
    }
    return $out;
};
$fresh = static function () use ($log, $work): void {
    file_put_contents($log, '');
    foreach (glob("$work/contact-form/data/messages/*.json") ?: [] as $f) {
        unlink($f);
    }
    @unlink("$work/contact-form/data/counters.json");
};
$kept = static function () use ($work): array {
    return array_map(static function (string $f): array {
        return json_decode(file_get_contents($f), true);
    }, glob("$work/contact-form/data/messages/*.json") ?: []);
};
$settle = static function () { usleep(400000); };
$good = ['name' => 'سارة أحمد', 'email' => 'sara@example.com', 'phone' => '0100 123 4567', 'subject' => 'Prices', 'message' => "هل المقاس الكبير متاح؟\nشكرًا"];
$post = static function (array $f, array $h = []) use ($http, $port, $settle): array {
    $r = $http('POST', '/contact.php', $f, array_merge(["Referer: http://127.0.0.1:$port/ar/contact.html#form", 'Accept-Language: ar'], $h));
    $settle();
    return $r;
};

echo "-- the key\n";
$cli = static function (string $what, string $in) use ($work): array {
    $p = proc_open([PHP_BINARY, "$work/contact-form/cli.php", $what], [['pipe', 'r'], ['pipe', 'w'], ['pipe', 'w']], $io);
    fwrite($io[0], $in . "\n");
    fclose($io[0]);
    $o = stream_get_contents($io[1]) . stream_get_contents($io[2]);
    return [proc_close($p), $o];
};
$is('a wrong key is refused', $cli('key', 'wrongkey1234')[0], 1);
$is('nothing was saved', is_file("$work/contact-form/data/settings.json"), false);
touch("$log.down");
$is('no answer from Akismet does not save a key', $cli('key', 'goodkey12345')[0], 1);
unlink("$log.down");
$is('a good key is saved', $cli('key', 'goodkey12345')[0], 0);
$is('verify-key got the key and the site, form-encoded', [$calls('/1.1/verify-key')[0]['post'], strpos($calls('/1.1/verify-key')[0]['type'], 'application/x-www-form-urlencoded')], [['api_key' => 'wrongkey1234', 'blog' => "http://127.0.0.1:$port"], 0]);
$is('the settings file is private', substr(sprintf('%o', fileperms("$work/contact-form/data/settings.json")), -3), '600');

echo "-- a real message\n";
$fresh();
$r = $post($good);
$is('the visitor sees a thank-you page', [$r[0], strpos($r[1], 'Thank you') !== false], [200, true]);
$c = $calls('/1.1/comment-check');
$is('Akismet was asked once', count($c), 1);
$q = $c[0]['post'];
$is('type, author, mail', [$q['comment_type'], $q['comment_author'], $q['comment_author_email']], ['contact-form', 'سارة أحمد', 'sara@example.com']);
$is('content with its line break', $q['comment_content'], "هل المقاس الكبير متاح؟\nشكرًا");
$is('address, browser, page of the form', [$q['user_ip'], $q['user_agent'], $q['permalink']], ['127.0.0.1', 'Mozilla/5.0 (test)', "http://127.0.0.1:$port/ar/contact.html"]);
$is('typed fields go as contact_form_field_', $q['contact_form_field_phone'] ?? null, '0100 123 4567');
$is('a choice from a list is not sent', isset($q['contact_form_field_subject']), false);
$is('the hidden field is named, and empty', [$q['honeypot_field_name'], $q['company_fax']], ['company_fax', '']);
$is('the key is not looked at again', count($calls('/1.1/verify-key')), 0);
$w = $calls('/api/v1/messages/template');
$is('one WhatsApp message', count($w), 1);
$is('template, number, words', [$w[0]['json']['to'], $w[0]['json']['template'], $w[0]['json']['variables'][0]], ['201001234567', 'new_form', 'contact']);
$is('the text on one line', $w[0]['json']['variables'][1], 'name: سارة أحمد · email: sara@example.com · message: هل المقاس الكبير متاح؟ شكرًا · phone: 0100 123 4567 · subject: Prices');
$m = $kept()[0];
$is('kept as new, clean, sent', [$m['state'], $m['verdict'], $m['sent']], ['new', 'clean', 'whatsapp']);
$is('the file is private', substr(sprintf('%o', fileperms(glob("$work/contact-form/data/messages/*.json")[0])), -3), '600');

$fresh();
$post(['Where did you hear?' => 'a friend'] + $good);
$is('a field name with spaces, written as Akismet asks', $calls('/1.1/comment-check')[0]['post']['contact_form_field_where_did_you_hear'] ?? null, 'a friend');

echo "-- fields that are missing\n";
$fresh();
$short = $good;
unset($short['email'], $short['phone']);
$is('no way to answer: refused', $post($short)[0], 422);
$no = $good;
unset($no['email']);
$post($no);
$is('without a mail address the field is left out', array_key_exists('comment_author_email', $calls('/1.1/comment-check')[0]['post']), false);
$is('a wrong mail address is refused', $post(['email' => 'sara@@x'] + $good)[0], 422);
$is('Arabic digits in a phone number are fine', $post(['phone' => '٠١٠٠١٢٣٤٥٦٧'] + $good)[0], 200);
$is('an empty message is refused', $post(['message' => " \n "] + $good)[0], 422);
$is('a list instead of a text does no harm', $post(['name' => ['x' => 'y']] + $good)[0], 422);
$is('GET goes back to the form', $http('GET', '/contact.php')[0], 303);
$j = $post($good, ['Accept: application/json']);
$is('JSON for a form that sends with JavaScript', json_decode($j[1], true)['ok'], true);
$j = $post(['message' => ''] + $good, ['Accept: application/json']);
$is('JSON names the wrong field', json_decode($j[1], true)['fields'], ['message']);
$fresh();
$post(['name' => "Eve\r\nBcc: all@example.com"] + $good);
$is('line breaks in a name are gone', $kept()[0]['fields']['name'], 'Eve Bcc: all@example.com');

echo "-- spam\n";
$fresh();
$r = $post(['message' => 'best casino bonus'] + $good);
$is('the visitor sees the same page', [$r[0], strpos($r[1], 'Thank you') !== false], [200, true]);
$is('held, and nobody was disturbed', [$kept()[0]['state'], $kept()[0]['verdict'], count($calls('/api/v1/messages/template'))], ['held', 'spam', 0]);
$post(['message' => 'blatant rubbish'] + $good);
$is('blatant spam is not even kept', count($kept()), 1);
$post(['company_fax' => 'x'] + $good);
$is('a filled hidden field reaches Akismet', array_column(array_column($calls('/1.1/comment-check'), 'post'), 'company_fax')[2], 'x');

echo "-- Akismet does not answer\n";
$fresh();
touch("$log.down");
$post($good);
$m = $kept()[0];
$is('no verdict is neither spam nor clean', [$m['state'], $m['verdict'], $m['again_at'] > time()], ['new', 'none', true]);
$is('the message still arrives', count($calls('/api/v1/messages/template')), 1);
unlink("$log.down");
$m['again_at'] = time() - 1;
file_put_contents("$work/contact-form/data/messages/{$m['id']}.json", json_encode($m));
$cli('chores', '');
$is('asked again later, not sent twice', [$kept()[0]['verdict'], $kept()[0]['again_at'], count($calls('/api/v1/messages/template'))], ['clean', 0, 1]);

echo "-- Akismet wants to look twice\n";
$fresh();
$post(['message' => 'please look twice then spam'] + $good);
$is('delivered, and noted for later', [$kept()[0]['verdict'], $kept()[0]['again_at'] > 0], ['clean', true]);
sleep(2);
$cli('chores', '');
$c = $calls('/1.1/comment-check');
$is('the same request with recheck_reason', [end($c)['post']['recheck_reason'] ?? '', array_diff_assoc(end($c)['post'], $c[0]['post'])], ['recheck', ['recheck_reason' => 'recheck']]);
$is('now held', $kept()[0]['state'], 'held');

echo "-- the messages page\n";
$jar = "$work/jar";
$p = $http('GET', '/messages.php', [], [], $jar);
$is('a password is asked for', [strpos($p[1], 'type="password"') !== false, strpos($p[1], 'سارة') === false], [true, true]);
$token = static function (string $html): string {
    return preg_match('/name="token" value="([0-9a-f]+)"/', $html, $x) ? $x[1] : '';
};
$t = $token($p[1]);
$is('a wrong password', strpos($http('POST', '/messages.php', ['do' => 'in', 'token' => $t, 'password' => 'x'], [], $jar)[1], 'not the password') !== false, true);
$is('no token, no entry', strpos($http('POST', '/messages.php', ['do' => 'in', 'password' => 'correct horse'], [], $jar)[1], 'open for too long') !== false, true);
$is('the right password', $http('POST', '/messages.php', ['do' => 'in', 'token' => $t, 'password' => 'correct horse'], [], $jar)[0], 303);
$fresh();
$post(['message' => 'casino night at our school', 'name' => '<b>Eve</b>'] + $good);
$post($good);
$p = $http('GET', '/messages.php?show=held', [], [], $jar);
$is('the held message is there, as text', [strpos($p[1], '&lt;b&gt;Eve') !== false, strpos($p[1], '<b>Eve') === false], [true, true]);
$t = $token($p[1]);
$held = array_values(array_filter($kept(), static function ($m) { return $m['state'] === 'held'; }))[0];
$new = array_values(array_filter($kept(), static function ($m) { return $m['state'] === 'new'; }))[0];
$is('without the token nothing happens', [$http('POST', '/messages.php', ['do' => 'ham', 'id' => $held['id']], [], $jar)[0], count($calls('/1.1/submit-ham'))], [200, 0]);
$http('POST', '/messages.php?show=held', ['do' => 'ham', 'id' => $held['id'], 'token' => $t], [], $jar);
$asked = array_values(array_filter($calls('/1.1/comment-check'), static function ($c) { return strpos($c['post']['comment_content'], 'casino') !== false; }))[0]['post'];
$is('"Not spam": submit-ham gets the first request, unchanged', $calls('/1.1/submit-ham')[0]['post'] ?? null, $asked);
$is('and the message is delivered now', [count($calls('/api/v1/messages/template')), json_decode(file_get_contents("$work/contact-form/data/messages/{$held['id']}.json"), true)['state']], [2, 'new']);
$http('POST', '/messages.php', ['do' => 'spam', 'id' => $new['id'], 'token' => $t], [], $jar);
$asked = array_values(array_filter($calls('/1.1/comment-check'), static function ($c) { return strpos($c['post']['comment_content'], 'casino') === false; }))[0]['post'];
$is('"This is spam": submit-spam gets the first request, unchanged', $calls('/1.1/submit-spam')[0]['post'] ?? null, $asked);
$http('POST', '/messages.php', ['do' => 'spam', 'id' => $new['id'], 'token' => $t], [], $jar);
$is('pressing twice reports once', count($calls('/1.1/submit-spam')), 1);
touch("$log.down");
$p = $http('POST', '/messages.php', ['do' => 'spam', 'id' => $held['id'], 'token' => $t], [], $jar);
$is('Akismet away: moved, and the page says so', strpos($p[1], 'could not be reached') !== false, true);
unlink("$log.down");
$http('POST', '/messages.php', ['do' => 'spam', 'id' => $held['id'], 'token' => $t], [], $jar);
$is('the second press reports it', count($calls('/1.1/submit-spam')), 3); // the refused one is in the log as well
$is('a made-up number is harmless', $http('POST', '/messages.php', ['do' => 'delete', 'id' => '../../config', 'token' => $t], [], $jar)[0], 200);
$is('config.php is still there', is_file("$work/contact-form/config.php"), true);
$p = $http('POST', '/messages.php?show=settings', ['do' => 'key', 'key' => 'wrongkey1234', 'token' => $t], [], $jar);
$is('a wrong key in the page changes nothing', [strpos($p[1], 'does not know') !== false, strpos($p[1], '345</bdi>') !== false], [true, true]);
$http('POST', '/messages.php', ['do' => 'delete', 'id' => $held['id'], 'token' => $t], [], $jar);
$is('delete', is_file("$work/contact-form/data/messages/{$held['id']}.json"), false);
$settings(['password_hash' => password_hash('another one', PASSWORD_BCRYPT, ['cost' => 4])]);
$is('a new password signs everybody out', strpos($http('GET', '/messages.php', [], [], $jar)[1], 'type="password"') !== false, true);
$settings();
$jar2 = "$work/jar2";
$t2 = $token($http('GET', '/messages.php', [], [], $jar2)[1]);
@unlink("$work/contact-form/data/counters.json");
for ($i = 0; $i < 5; $i++) {
    $http('POST', '/messages.php', ['do' => 'in', 'token' => $t2, 'password' => "try$i"], [], $jar2);
}
$is('after five wrong passwords even the right one waits', strpos($http('POST', '/messages.php', ['do' => 'in', 'token' => $t2, 'password' => 'correct horse'], [], $jar2)[1], 'Too many tries') !== false, true);

echo "-- limits and WhatsApp faults\n";
$fresh();
touch("$log.busy");
$post($good);
usleep(600000);
$c = $calls('/api/v1/messages/template');
$is('busy: asked again with the same reference', [count($c), $c[0]['json']['reference'] === $c[1]['json']['reference']], [2, true]);
$fresh();
touch("$log.unsure");
$post($good);
$is('"not known" is not sent again', [count($calls('/api/v1/messages/template')), $kept()[0]['sent']], [1, 'whatsapp failed (UNCERTAIN)']);
unlink("$log.unsure");
$settings(['whatsapp_per_hour' => 1]);
$fresh();
$post($good);
$post($good);
$is('over the hourly limit the message waits on the page', [count($calls('/api/v1/messages/template')), count($kept())], [1, 2]);
$settings(['per_visitor_per_hour' => 2]);
$fresh();
$post($good);
$post($good);
$is('the third message of one visitor in an hour', $post($good)[0], 429);
$settings(['language' => 'ar', 'thanks_url' => '/thanks.html']);
$fresh();
$r = $post($good);
$is('own thank-you page', [$r[0], strpos($r[2], 'Location: /thanks.html') !== false], [303, true]);
$is('Arabic answers', strpos($post(['message' => ''] + $good)[1], 'راجع هذه الخانات') !== false, true);
$cli('key', '');
$fresh();
$post(['company_fax' => 'x'] + $good);
$post($good);
$k = $kept();
$is('without a key only the hidden field decides', [count($calls('/1.1/comment-check')), array_column($k, 'state')], [0, ['held', 'new']]);
$m = $k[1];
$m['at'] = time() - 200 * 86400;
file_put_contents("$work/contact-form/data/messages/{$m['id']}.json", json_encode($m));
$cli('chores', '');
$is('old messages are deleted', count($kept()), 1);
$settings(['client_ip_header' => 'CF-Connecting-IP']);
$cli('key', 'goodkey12345');
$fresh();
$post($good, ['CF-Connecting-IP: 203.0.113.9']);
$is('the visitor behind a proxy', $calls('/1.1/comment-check')[0]['post']['user_ip'], '203.0.113.9');
$settings(['site' => 'example.com']);
$is('a wrong setting: the visitor gets an apology, not the reason', [$post($good)[0], strpos($post($good)[1], 'config.php') === false], [500, true]);

$notes = array_filter(file("$work/php.log") ?: [], static function (string $l): bool {
    return strpos($l, 'PHP ') !== false;
});
$is('no PHP warnings', array_values($notes), []);
echo $bad ? "$bad WRONG" : 'ALL OK', ' on PHP ', PHP_VERSION, "\n";
exit($bad ? 1 : 0);
