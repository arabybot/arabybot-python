<?php
require __DIR__ . '/../php/whatsapp-link-guard.php';
$n = 0; $bad = 0;
$ok = function (bool $c, string $what) use (&$n, &$bad) { $n++; if (! $c) { $bad++; echo "FAILED: $what\n"; } };
$o = ['secret' => 'S', 'phone' => '+20 100 123 4567', 'text' => 'مرحبًا & أهلًا', 'hostnames' => ['shop.example']];
$says = fn ($r) => fn (string $u, array $f, int $t) => $r;
$good = ['success' => true, 'hostname' => 'shop.example'];

[$s, $b] = whatsapp_link_guard_decide($o, 'POST', ['token' => 'T'], $says($good));
$ok($s === 200 && $b['number'] === '+201001234567' && $b['url'] === 'https://wa.me/201001234567?text=' . rawurlencode('مرحبًا & أهلًا'), 'accepted');
$ok(whatsapp_link_guard_link(['phone' => '٠٠٢٠١٠٠١٢٣٤٥٦٧'])['number'] === '+201001234567', 'Arabic digits and 00');
foreach ([
    ['GET', ['token' => 'T'], $good, 405, 'method'], ['POST', [], $good, 400, 'missing-token'], ['POST', ['token' => ['a']], $good, 400, 'missing-token'],
    ['POST', ['token' => str_repeat('x', 9000)], $good, 400, 'missing-token'], ['POST', ['token' => 'T', 'contact' => 'x'], $good, 400, 'unknown-contact'],
    ['POST', ['token' => 'T', 'contact' => ['x']], $good, 400, 'unknown-contact'], ['POST', ['token' => 'T'], ['success' => false], 403, 'refused'],
    ['POST', ['token' => 'T'], ['success' => 'true'], 403, 'refused'], ['POST', ['token' => 'T'], ['success' => true, 'hostname' => 'evil.example'], 403, 'other-site'], ['POST', ['token' => 'T'], null, 502, 'service-unreachable'],
] as [$m, $f, $r, $status, $error]) {
    [$s, $b] = whatsapp_link_guard_decide($o, $m, $f, $says($r));
    $ok($s === $status && $b === ['error' => $error], $error . ' ' . json_encode([$s, $b]));
}
foreach ([['phone' => '201001234567'], ['secret' => 'S', 'service' => 'x', 'phone' => '201001234567'], ['secret' => 'S', 'phone' => '0100']] as $wrong) {
    try { whatsapp_link_guard_decide($wrong, 'POST', ['token' => 'T'], $says($good)); $ok(false, 'wrong settings accepted'); } catch (InvalidArgumentException $e) { $ok(true, ''); }
}
$cap = ['service' => 'cap', 'secret' => 'S', 'phone' => '201001234567', 'endpoint' => 'https://cap.example.com/0123456789/'];
$asked = [];
[$s] = whatsapp_link_guard_decide($cap, 'POST', ['cap-token' => 'T'], function (...$a) use (&$asked) { $asked = $a; return ['success' => true]; });
$ok($s === 200 && $asked[0] === 'https://cap.example.com/0123456789/siteverify' && $asked[3] === true, 'Cap is asked at its own address, in JSON');
foreach ([['endpoint' => ''], ['endpoint' => 'https://cap.example.com/'], ['hostnames' => ['shop.example']]] as $wrong) {
    try { whatsapp_link_guard_decide($wrong + $cap, 'POST', ['token' => 'T'], $says($good)); $ok(false, 'wrong Cap settings accepted'); } catch (InvalidArgumentException $e) { $ok(true, ''); }
}
if (getenv('LIVE')) {
    $live = fn ($service, $secret, $token) => whatsapp_link_guard_decide(['service' => $service, 'secret' => $secret, 'phone' => '201001234567'], 'POST', ['token' => $token])[0];
    $ok($live('turnstile', '1x0000000000000000000000000000000AA', 'XXXX.DUMMY.TOKEN.XXXX') === 200, 'Turnstile passes');
    $ok($live('turnstile', '2x0000000000000000000000000000000AA', 'XXXX.DUMMY.TOKEN.XXXX') === 403, 'Turnstile refuses');
    $ok($live('hcaptcha', '0x0000000000000000000000000000000000000000', '10000000-aaaa-bbbb-cccc-000000000001') === 200, 'hCaptcha passes');
    $ok($live('hcaptcha', '0x0000000000000000000000000000000000000000', 'made-up') === 403, 'hCaptcha refuses');
}
echo "$n checks, $bad failed\n"; exit($bad ? 1 : 0);
