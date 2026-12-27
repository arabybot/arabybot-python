<?php

/** The app's tests: php tests/run.php. No network, no other program needed. */

declare(strict_types=1);

use ArabyHost\DomainWatch as W;

error_reporting(E_ALL);
set_error_handler(static fn (int $n, string $text, string $file, int $line) => throw new ErrorException($text, 0, $n, $file, $line));
require __DIR__.'/fakes.php';

$passed = 0;
$is = static function (mixed $got, mixed $want, string $what) use (&$passed): void {
    if ($got !== $want) {
        fwrite(STDERR, "FAILED: $what\n  got  ".var_export($got, true)."\n  want ".var_export($want, true)."\n");
        exit(1);
    }
    $passed++;
};

// ---------------------------------------------------------------- names
foreach ([
    'example.com' => 'example.com', ' https://Shop.Example.com/a?b ' => 'shop.example.com', 'example.com.' => 'example.com', 'مثال.com' => 'xn--mgbh0fb.com', 'example.com:8080' => 'example.com',
    'localhost' => null, '192.0.2.1' => null, '-bad.com' => null, 'a b.com' => null, '' => null, 'example.c' => null, str_repeat('a', 64).'.com' => null, '<script>.com' => null, "ex\u{202e}ample.com" => null,
] as $in => $want) {
    $is(W\Name::clean((string) $in), $want, "clean name: $in");
}
$is(W\Name::registered('www.example.co.uk'), 'example.co.uk', 'a name under co.uk');
$is(W\Name::registered('a.b.example.com'), 'example.com', 'a name under com');
$is(W\Name::registered('co.uk'), 'co.uk', 'two parts stay');
$is(W\Name::show('xn--mgbh0fb.com'), 'مثال.com', 'a name for people');

// ---------------------------------------------------------------- the session token
$secret = 'shh';
$sign = static function (array $claims, string $key = 'shh', string $alg = 'HS256'): string {
    $e = static fn (string $t): string => rtrim(strtr(base64_encode($t), '+/', '-_'), '=');
    $text = $e(json_encode(['alg' => $alg, 'typ' => 'JWT'])).'.'.$e(json_encode($claims));

    return $text.'.'.$e(hash_hmac('sha256', $text, $key, true));
};
$claims = ['iss' => 'https://a.myshopify.com/admin', 'dest' => 'https://a.myshopify.com', 'aud' => 'id', 'sub' => '1', 'exp' => time() + 60, 'nbf' => time() - 1, 'iat' => time() - 1];
$shopify = new FakeShopify('id', $secret);
$is($shopify->shopOf($sign($claims)), 'a.myshopify.com', 'a good token');
foreach ([
    'another key' => $sign($claims, 'other'), 'an old one' => $sign(['exp' => time() - 60] + $claims), 'one from the future' => $sign(['nbf' => time() + 90] + $claims), 'for another app' => $sign(['aud' => 'other'] + $claims),
    'without an algorithm' => $sign($claims, 'shh', 'none'), 'another shop in iss' => $sign(['iss' => 'https://b.myshopify.com/admin'] + $claims), 'a foreign address' => $sign(['dest' => 'https://evil.example', 'iss' => 'https://evil.example/admin'] + $claims),
    'no end' => $sign(array_diff_key($claims, ['exp' => 1])), 'a text as end' => $sign(['exp' => (string) (time() + 60)] + $claims), 'four parts' => $sign($claims).'.x', 'nothing' => '', 'a space inside' => ' '.$sign($claims), 'padding' => $sign($claims).'=',
] as $what => $token) {
    $is($shopify->shopOf($token), null, "a token with $what");
}
$is((new FakeShopify('id', ''))->shopOf($sign($claims, '')), null, 'no key on the server lets nobody in');
$is((new FakeShopify('id', ''))->isFromShopify('{}', base64_encode(hash_hmac('sha256', '{}', '', true))), false, 'no key on the server believes no message');

// ---------------------------------------------------------------- the checks
$net = new FakeNet;
$store = new W\Store(':memory:');
$net->web['https://data.iana.org/rdap/dns.json'] = [200, json_encode(['services' => [[['com', 'uk'], ['https://r.example/']], [['old'], ['http://plain.example/']]]])];
$rdap = static fn (string $ends, array $status = ['active']): array => [200, json_encode(['objectClassName' => 'domain', 'status' => $status, 'events' => [['eventAction' => 'expiration', 'eventDate' => $ends]], 'entities' => [['roles' => ['registrar'], 'vcardArray' => ['vcard', [['fn', [], 'text', 'Some Registrar']]]]]])];
$in = static fn (int $days): string => gmdate('Y-m-d', time() + $days * 86400);
$net->web['https://r.example/domain/shop.com'] = $rdap($in(200).'T10:00:00Z');
$checks = new W\Checks($net, new W\Registry($net, $store));
$codes = static function (array $result, string $group): array {
    return array_map(static fn (array $f): string => $f['code'].':'.$f['level'], $result['groups'][$group] ?? []);
};
$good = [
    'shop.com '.DNS_A => [['ip' => '23.227.38.65']], 'www.shop.com '.DNS_A => [['ip' => '23.227.38.74']], 'www.shop.com '.DNS_CNAME => [['target' => 'shops.myshopify.com']],
    'shop.com '.DNS_MX => [['target' => 'mx.mail.example']], 'shop.com '.DNS_TXT => [['entries' => ['v=spf1 include:_spf.mail.example ~all']]], '_dmarc.shop.com '.DNS_TXT => [['entries' => ['v=DMARC1; ', 'p=none;']]],
    'shop.com '.DNS_NS => [['target' => 'ns2.host.example'], ['target' => 'ns1.host.example']], '_spf.mail.example '.DNS_TXT => [['entries' => ['v=spf1 ip4:192.0.2.0/24 -all']]],
];
$net->dns = $good;
$r = $checks->look('shop.com', true, null);
$is([$r['level'], $r['ends'], $r['days'], $r['registrar'], $r['ns']], ['ok', $in(200), 200, 'Some Registrar', ['ns1.host.example', 'ns2.host.example']], 'a healthy store');
$is($codes($r, 'store'), ['store_ok:ok', 'store_ok:ok'], 'both spellings lead to the store');
$is($codes($r, 'mail'), ['mx_ok:ok', 'spf_ok:ok', 'dmarc_watch:ok'], 'healthy mail');
$is(count($codes($r, 'certificate')), 2, 'two certificates');

$net->dns = ['www.shop.com '.DNS_A => []] + $good;
$is($codes($checks->look('shop.com', true, null), 'store'), ['store_ok:ok', 'store_none:warn'], 'www is missing');
$net->dns = ['shop.com '.DNS_A => []] + $good;
$r = $checks->look('shop.com', true, null);
$is([$codes($r, 'store'), $r['groups']['store'][0]['records'][0]], [['store_none:bad', 'store_ok:ok'], ['A', '@', '23.227.38.65']], 'the store has no address');
$net->dns = ['shop.com '.DNS_A => [['ip' => '23.227.38.65'], ['ip' => '198.51.100.7']]] + $good;
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_mixed:bad', 'one address too many');
$net->dns = ['shop.com '.DNS_AAAA => [['ipv6' => '2a01:4f8::1']]] + $good;
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_mixed:bad', 'an old IPv6 address next to a good IPv4 one');
$net->dns = ['shop.com '.DNS_AAAA => [['ipv6' => '2620:127:f00f:5::']]] + $good;
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_ok:ok', "Shopify's own IPv6 address");
$net->dns = ['shop.com '.DNS_A => [['ip' => '104.21.4.86']]] + $good;
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_elsewhere:bad', 'a dead address elsewhere');
$net->front = ['shop.com' => ['opens' => true]];
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_elsewhere:warn', 'a site that opens elsewhere');
$net->front = ['shop.com' => ['shopify' => true, 'opens' => true]];
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_front:info', 'the store behind another service');
$net->front = ['shop.com' => ['to' => 'www.shop.com', 'opens' => true]];
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_forward:ok', 'one spelling sends visitors to the other');
$net->front = ['shop.com' => ['to' => 'evil.example', 'opens' => true]];
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'store_elsewhere:warn', 'visitors sent to a stranger');
$net->front = [];
$net->dns = ['shop.com '.DNS_A => false, 'shop.com '.DNS_AAAA => false] + $good;
$is($codes($checks->look('shop.com', true, null), 'store')[0], 'dns_silent:unknown', 'silence is not a fault');
$is($codes($checks->look('uk.shop.com', true, null), 'store'), ['store_none:bad'], 'a store on a third name has one spelling');

$cert = static fn (int $days, string $names, array $issuer = ['O' => 'X']): array => ['validTo_time_t' => time() + $days * 86400, 'issuer' => $issuer, 'extensions' => ['subjectAltName' => $names]];
$net->dns = $good;
foreach ([
    'cert_ended' => ['trusted' => false, 'late' => false, 'cert' => $cert(-3, 'DNS:shop.com')], 'cert_name' => ['trusted' => false, 'late' => false, 'cert' => $cert(50, 'DNS:other.com, DNS:*.shop.com')],
    'cert_untrusted' => ['trusted' => false, 'late' => false, 'cert' => $cert(50, 'DNS:shop.com')], 'cert_none' => ['trusted' => false, 'late' => false, 'cert' => null], 'cert_ends' => ['trusted' => true, 'late' => false, 'cert' => $cert(6, 'DNS:shop.com')],
] as $code => $seen) {
    $net->cert = ['shop.com' => $seen];
    $is($codes($checks->look('shop.com', true, null), 'certificate')[0], $code.':bad', $code);
    $is(str_starts_with($codes($checks->look('shop.com', false, null), 'certificate')[0], $code.'_other:'), true, $code.' on a site that is not the store');
}
$net->cert = ['shop.com' => ['trusted' => false, 'late' => true, 'cert' => null]];
$is($codes($checks->look('shop.com', true, null), 'certificate')[0], 'cert_late:unknown', 'a slow answer is not a fault');
$net->cert = ['shop.com' => ['trusted' => false, 'late' => false, 'cert' => null]];
$net->dns = ['shop.com '.DNS_CAA => [['tag' => 'issue', 'value' => 'digicert.com'], ['tag' => 'iodef', 'value' => 'mailto:a@b.c']]] + $good;
$r = $checks->look('shop.com', true, null);
$is([$codes($r, 'certificate')[1], $r['groups']['certificate'][1]['v']['list']], ['caa:warn', 'digicert.com'], 'CAA is named when the certificate is missing');
$net->cert = [];
$is(count($codes($checks->look('shop.com', true, null), 'certificate')), 2, 'CAA is not named when all is well');

$mail = static function (array $change) use ($net, $good, $checks, $codes): array {
    $net->dns = $change + $good;

    return $codes($checks->look('shop.com', true, null), 'mail');
};
$is($mail(['shop.com '.DNS_MX => []])[0], 'mx_none:info', 'no mail');
$is($mail(['shop.com '.DNS_MX => [['target' => '.']]])[0], 'mx_none:info', 'a domain that says it takes no mail');
$is($mail(['shop.com '.DNS_TXT => []])[1], 'spf_none:warn', 'no SPF');
$is($mail(['shop.com '.DNS_TXT => [], 'shop.com '.DNS_MX => []])[1], 'spf_unneeded:info', 'no SPF and no mail');
$is($mail(['shop.com '.DNS_TXT => [['entries' => ['v=spf1 -all']], ['entries' => ['v=spf1 a -all']]]])[1], 'spf_two:bad', 'two SPF records');
$is($mail(['shop.com '.DNS_TXT => [['entries' => ['v=spf1 +all']]]])[1], 'spf_open:bad', 'SPF for everybody');
$is($mail(['shop.com '.DNS_TXT => [['entries' => ['v=spf1 '.implode(' ', array_map(static fn (int $i): string => "include:s$i.example", range(1, 11))).' -all']]]])[1], 'spf_long:bad', 'too many questions');
$is($mail(['shop.com '.DNS_TXT => [['entries' => ['v=spf1 include:loop.example -all']]], 'loop.example '.DNS_TXT => [['entries' => ['v=spf1 include:loop.example -all']]]])[1], 'spf_ok:ok', 'a record that names itself ends');
$is($mail(['_dmarc.shop.com '.DNS_TXT => []])[2], 'dmarc_none_store:warn', 'no DMARC');
$is($mail(['_dmarc.shop.com '.DNS_TXT => [['entries' => ['v=DMARC1; p=reject']], ['entries' => ['v=DMARC1; p=none']]]])[2], 'dmarc_two:bad', 'two DMARC records');
$is($mail(['_dmarc.shop.com '.DNS_TXT => [['entries' => ['v=DMARC1; p=nothing']]]])[2], 'dmarc_broken:bad', 'an unreadable policy');
$is($mail(['_dmarc.shop.com '.DNS_TXT => [['entries' => ['v=DMARC1;p=quarantine;rua=mailto:a@b.c']]]])[2], 'dmarc_ok:ok', 'a strict policy');

$net->dns = $good;
$registry = static function (array $answer, ?string $own = null) use ($net, $store, $codes): array {
    $net->web['https://r.example/domain/shop.com'] = $answer;
    $r = (new W\Checks($net, new W\Registry($net, $store)))->look('shop.com', false, $own);

    return [$codes($r, 'registration'), $r['ends']];
};
$is($registry($rdap($in(20))), [['ends_soon:warn'], $in(20)], 'ends within a month');
$is($registry($rdap($in(5))), [['ends_soon:bad'], $in(5)], 'ends within a week');
$is($registry($rdap($in(-2))), [['ended:bad'], $in(-2)], 'has ended');
$is($registry($rdap($in(300), ['client hold', 'pending delete']))[0][0], 'delete:bad', 'the worst state is named');
$is($registry([500, '']), [['no_answer:unknown'], null], 'a registry with a fault');
$is($registry([404, '']), [['not_found:warn'], null], 'nobody registered it');
$is($registry([404, ''], $in(9))[0], ['ends_soon:warn'], 'the date the owner wrote');
$is($codes($checks->look('shop.eg', false, null), 'registration'), ['no_date:info'], 'a registry that publishes nothing');
$net->web['https://r.example/domain/co.uk'] = [200, json_encode(['objectClassName' => 'domain'])];
$net->web['https://r.example/domain/shop.co.uk'] = $rdap($in(90));
$is($checks->look('www.shop.co.uk', false, null)['registered'], 'shop.co.uk', 'the registered part, from the registry');
$is([$codes($checks->look('shop.com', false, null), 'store'), $codes($checks->look('shop.eg', false, null), 'store')], [['store_too:ok'], ['store_apart:info']], 'where a name added by hand leads is told, and is no fault');
$net->web['https://r.example/domain/shop.com'] = $rdap($in(200));

// ---------------------------------------------------------------- every finding has its words
foreach (W\Words::LANGUAGES as $language) {
    $words = W\Words::for($language);
    preg_match_all("/'((?:store|cert|mx|spf|dmarc|dns|ends|no|not)_[a-z_]+|caa|ended)'/", file_get_contents(__DIR__.'/../src/Checks.php'), $m);
    foreach ([...$m[1], 'hold', 'redemption', 'delete', 'cert_ends_other', 'cert_ended_other', 'cert_name_other', 'cert_untrusted_other', 'cert_none_other', 'cert_ended', 'cert_name', 'cert_untrusted', 'dmarc_none', 'ended', 'ends_soon', 'ends_fine', 'spf_none'] as $code) {
        $said = $words->finding(['code' => $code, 'v' => ['name' => 'shop.com', 'date' => '2027-03-01', 'days' => 3, 'list' => 'a.b', 'issuer' => 'X', 'n' => 3, 'text' => 't', 'ending' => 'eg', 'policy' => 'reject', 'to' => 'www.shop.com']]);
        $is(preg_match('/\{[a-z]+\}/', implode($said)), 0, "$language $code has no empty place");
    }
}
$is([W\Words::for('ar')->days(2), W\Words::for('ar')->days(5), W\Words::for('ar')->days(14), W\Words::for('en-GB')->days(1), W\Words::for('fr')->days(0)], ['يومان', '5 أيام', '14 يومًا', '1 day', 'moins d’un jour'], 'days are counted as each language does');
$is([W\Words::for('de')->language, W\Words::for('ar-EG')->language, W\Words::for('fr')->date('2027-03-01')], ['en', 'ar', '1er mars 2027'], 'languages');
$is(W\Words::for('fr')->finding(['code' => 'cert_ok', 'v' => ['name' => 'allo.com', 'date' => '2027-03-02', 'days' => 9, 'issuer' => 'X']])[0], 'Le certificat d’allo.com est valable jusqu’au 2 mars 2027', 'French shortens "de"');

// ---------------------------------------------------------------- what is worth a message
$at = static fn (?int $days, array $more = []): array => $more + ['registered' => 'shop.com', 'ends' => $days === null ? null : $in($days), 'days' => $days, 'groups' => [], 'ns' => ['ns1.a'], 'mx' => ['mx.a']];
$told = null;
$kinds = [];
// The end stays the same day while time passes.
$end = $in(40);
foreach ([40, 31, 30, 29, 14, 13, 7, 3, 2, 1, 0, -1, -2] as $days) {
    [$news, $told] = W\News::compare('shop.com', ['ends' => $end, 'days' => $days] + $at(1), $told);
    $kinds[] = $news === [] ? '' : $news[0]['kind'].$news[0]['v']['days'];
}
$is($kinds, ['', '', 'ends30', '', 'ends14', '', 'ends7', 'ends3', '', 'ends1', '', 'ended1', ''], 'one message at each step');
[$news, $told] = W\News::compare('shop.com', $at(365), $told);
$is([$news, $told['step']], [[], null], 'after a renewal it starts over');
[$news] = W\News::compare('shop.com', $at(5), null);
$is(count($news), 1, 'a domain added late is told once, not at every step passed');
$bad = ['groups' => ['store' => [['code' => 'store_none', 'level' => 'bad', 'v' => ['name' => 'shop.com']]]]];
[$news, $told] = W\News::compare('shop.com', $at(300, $bad), null);
$is($news, [], 'a fault seen once is not told');
[$news, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
$is($news[0]['kind'] ?? null, 'found', 'seen twice it is');
[$news, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
$is($news, [], 'and only once');
[, $told] = W\News::compare('shop.com', $at(300, ['groups' => ['store' => [['code' => 'dns_silent', 'level' => 'unknown', 'v' => []]]]]), $told);
[$news, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
[$news2, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
$is([$news, $news2], [[], []], 'silence in between does not start it again');
[, $told] = W\News::compare('shop.com', $at(300), $told);
[, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
[$news, $told] = W\News::compare('shop.com', $at(300, $bad), $told);
$is(count($news), 1, 'repaired and broken again is news again');
$else = ['groups' => ['store' => [['code' => 'store_elsewhere', 'level' => 'warn', 'v' => ['name' => 'shop.com']]]]];
[, $t] = W\News::compare('shop.com', $at(300, $else), null);
[$news] = W\News::compare('shop.com', $at(300, $else), $t);
$is($news, [], 'a storefront built elsewhere from the start is no news');
[, $t] = W\News::compare('shop.com', $at(300), null);
[, $t] = W\News::compare('shop.com', $at(300, $else), $t);
[$news] = W\News::compare('shop.com', $at(300, $else), $t);
$is(count($news), 1, 'a store that starts to lead elsewhere is');
[$news] = W\News::compare('shop.com', $at(300, ['groups' => ['registration' => [['code' => 'hold', 'level' => 'bad', 'v' => ['name' => 'shop.com']]]]]), $told);
$is(count($news), 1, 'a hold is told at once');
[$news, $t] = W\News::compare('shop.com', $at(300, ['ns' => ['ns1.b']]), $told);
$is([$news[0]['kind'], $news[0]['v']['from'], $t['ns']], ['ns', 'ns1.a', ['ns1.b']], 'new name servers');
[$news, $t] = W\News::compare('shop.com', $at(300, ['ns' => [], 'mx' => []]), $told);
$is([$news, $t['ns'], $t['mx']], [[], ['ns1.a'], ['mx.a']], 'an empty answer changes nothing');

// ---------------------------------------------------------------- the pages
$config = ['client_id' => 'id', 'client_secret' => $secret, 'links' => ['help' => ['en' => 'https://h.example'], 'privacy' => 'https://p.example']];
$links = new W\Links('https://w.example', 'k');
$letters = new FakeLetters($links, 'a@w.example', 'domain-watch');
$web = new W\App($config, $store, $shopify, $checks, $links, $letters);
$call = static function (string $what, array $body = [], ?string $token = null) use ($web, $sign, $claims): array {
    [$status, $headers, $text] = $web->answer('POST', '/api/'.$what, [], ['authorization' => 'Bearer '.($token ?? $sign($claims))], json_encode($body));

    return [$status, json_decode($text, true), $headers];
};
[$status, $headers, $html] = $web->answer('GET', '/', ['shop' => 'a.myshopify.com', 'locale' => 'fr'], [], '');
$is([$status, $headers['Content-Security-Policy']], [200, "frame-ancestors https://a.myshopify.com https://admin.shopify.com; object-src 'none'; base-uri 'none'"], 'only this shop may frame the page');
$is(strpos($html, 'app-bridge.js') < strpos($html, 'polaris-2.js') && substr_count(substr($html, 0, strpos($html, 'app-bridge.js')), '<script') === 1, true, 'App Bridge is the first script');
$is(str_contains($html, 'lang="fr"') && str_contains($html, 'Paramètres'), true, 'the page speaks French');
$is(str_contains($web->answer('GET', '/', ['shop' => "x'; script-src *"], [], '')[1]['Content-Security-Policy'], 'script-src'), false, 'nothing gets into the header');
$is($web->answer('GET', '/nothing', [], [], '')[0], 404, 'no such page');
$is([$call('open', [], 'x.y.z')[0], $call('open', [], 'x.y.z')[2]['X-Shopify-Retry-Invalid-Session-Request']], [401, '1'], 'nobody without a token');
$is($web->answer('GET', '/api/open', [], ['authorization' => 'Bearer '.$sign($claims)], '')[0], 405, 'only POST');

$shopify->user = ['email' => 'Owner@Shop.com', 'email_verified' => true];
[$status, $data] = $call('open', ['hosts' => ['shop.com', 'a.myshopify.com', 7], 'locale' => 'en-US', 'name' => 'My shop']);
$is([$status, array_column($data['domains'], 'name'), $data['suggest'], $data['alerts']['on']], [200, ['shop.com'], 'Owner@Shop.com', false], 'the store opens');
$is($data['domains'][0]['result'], null, 'not looked at yet');
[$status, $data] = $call('look', ['name' => 'shop.com']);
$is([$status, $data['domain']['result']['level'], count($data['domain']['result']['groups'])], [200, 'ok', 4], 'a look');
$is($call('look', ['name' => 'stranger.com'])[0], 404, 'only names on the list');
$is([$call('add', ['name' => 'no'])[1]['error'], $call('add', ['name' => 'x.myshopify.com'])[1]['error']], ['bad_name', 'bad_name'], 'what cannot be added');
[, $data] = $call('add', ['name' => 'https://www.shop.com/products']);
$is([$data['name'], count($data['domains'])], ['shop.com', 1], 'a name on the list already, typed with www, is only opened');
$is([$call('add', ['name' => 'www.two.com'])[1]['name'], $call('add', ['name' => 'two.com'])[1]['name'], $call('add', ['name' => 'www.co'])[1]['name'], $call('add', ['name' => 'blog.two.com'])[1]['name']], ['two.com', 'two.com', 'www.co', 'blog.two.com'], 'with and without www is one domain');
$call('date', ['name' => 'two.com', 'date' => $in(40)]);
[, $data] = $call('open', ['hosts' => ['www.two.com']]);
$is(array_map(static fn (array $d): array => [$d['name'], $d['inStore'], $d['ownDate']], $data['domains']), [['www.two.com', true, $in(40)], ['blog.two.com', false, null], ['www.co', false, null]], 'the store takes over a name that was added by hand, with its date');
$is($call('add', ['name' => 'two.com'])[1]['name'], 'www.two.com', "and typing it opens the store's own");
$call('open', ['hosts' => ['shop.com']]);
$call('drop', ['name' => 'www.co']);
$call('drop', ['name' => 'blog.two.com']);
$is($call('add', ['name' => 'https://Shop.EG/'])[1]['name'], 'shop.eg', 'adding a name');
$is($call('date', ['name' => 'shop.eg', 'date' => '2027-02-31'])[1]['error'], 'bad_date', 'a day that does not exist');
[, $data] = $call('date', ['name' => 'shop.eg', 'date' => $in(12)]);
$is([$data['domain']['result']['own'], $data['domain']['result']['days']], [true, 12], 'a date of the owner');
$is($call('date', ['name' => 'shop.eg', 'date' => ''])[1]['domain']['result']['ends'], null, 'and without it');
for ($i = 0; $i < 18; $i++) {
    $call('add', ['name' => "n$i.com"]);
}
$is($call('add', ['name' => 'more.com'])[1]['error'], 'full', 'twenty are enough');
for ($i = 0; $i < 18; $i++) {
    $call('drop', ['name' => "n$i.com"]);
}
$call('drop', ['name' => 'shop.com']);
$is(array_column($call('open', ['hosts' => ['shop.com']])[1]['domains'], 'name'), ['shop.com', 'shop.eg'], "the store's own name cannot be dropped");
$is(array_column($call('open', [])[1]['domains'], 'name'), ['shop.com', 'shop.eg'], 'when Shopify does not answer, the list stays');
$is(array_column($call('open', ['hosts' => ['www.new.com']])[1]['domains'], 'name'), ['www.new.com', 'shop.eg'], 'a new main domain takes the place of the old one');
$call('open', ['hosts' => ['shop.com']]);
$other = $sign(['iss' => 'https://b.myshopify.com/admin', 'dest' => 'https://b.myshopify.com'] + $claims);
$is([$call('open', [], $other)[1]['domains'], $call('look', ['name' => 'shop.com'], $other)[0]], [[], 404], 'another shop sees nothing of this one');

// Alerts.
$is($call('settings', ['alerts' => true, 'email' => 'nope'])[1]['error'], 'bad_email', 'not an address');
$is([$call('settings', ['alerts' => true, 'email' => 'owner@shop.com', 'language' => 'auto'])[1]['said'], count($letters->sent), str_contains($letters->sent[0]['subject'], 'Alerts are on for My shop')], ['alerts_started', 1, true], "the person's own address starts at once");
$is($letters->sent[0]['stop'] !== null && str_contains($letters->sent[0]['html'], 'https://admin.shopify.com/store/a/apps/domain-watch'), true, 'the message can be stopped and opens the app');
[, $data] = $call('settings', ['alerts' => true, 'email' => 'friend@else.com', 'language' => 'ar']);
$is([$data['said'], $data['alerts']['confirmed'], $data['rtl'], count($store->watched())], ['confirm_sent', false, true, 0], 'another address has to say yes first');
preg_match('~/confirm\?t=(\S+)~', $letters->sent[1]['plain'], $m);
$is([$web->answer('GET', '/confirm', ['t' => $m[1]], [], '')[0], count($store->watched())], [200, 0], 'opening the link does nothing yet');
$is(str_contains($web->answer('POST', '/confirm', ['t' => $m[1].'0'], [], '')[2], 'no longer works'), true, 'a changed link does nothing');
$web->answer('POST', '/confirm', ['t' => $m[1]], [], '');
$is([count($store->watched()), count($letters->sent), str_contains($letters->sent[2]['html'], 'dir="rtl"')], [1, 3, true], 'the button turns alerts on, in Arabic');
$web->answer('POST', '/confirm', ['t' => $m[1]], [], '');
$is(count($letters->sent), 3, 'pressing it twice sends nothing more');
$is($web->answer('POST', '/stop', ['t' => $m[1]], [], '')[0] === 200 && count($store->watched()) === 1, true, 'the link that starts does not stop');
$end = parse_url($letters->sent[2]['stop'], PHP_URL_QUERY);
$web->answer('POST', '/stop', ['t' => substr($end, 2)], [], 'List-Unsubscribe=One-Click');
$is([count($store->watched()), $call('open', [])[1]['alerts']['on']], [0, false], 'one click stops them');
$is([$call('settings', ['alerts' => true, 'email' => 'friend@else.com'])[1]['said'], count($letters->sent)], ['alerts_started', 4], 'an address that said yes before starts again');
$is([$call('settings', ['alerts' => true, 'email' => 'friend@else.com', 'language' => 'fr'])[1]['said'], count($letters->sent)], ['saved', 4], 'a change of language alone sends nothing');
$is([$links->read('stop', $links->make('stop', 'a', 'b', time() - 500 * 86400)), $links->read('confirm', '')], [null, null], 'old and empty links');
$letters->news($store->shop('a.myshopify.com'), W\Words::for('en'), ['shop.com' => [['kind' => 'ends', 'v' => ['name' => 'shop.com', 'date' => '2027-03-01', 'days' => 3]], ['kind' => 'found', 'v' => ['code' => 'store_none', 'level' => 'bad', 'v' => ['name' => 'shop.com']]]]]);
$is([$letters->sent[4]['subject'], substr_count($letters->sent[4]['plain'], "\n\n")], ['shop.com: please look at this', 3], 'a message with two news');
$letters->news($store->shop('a.myshopify.com'), W\Words::for('ar'), ['shop.com' => [['kind' => 'found', 'v' => ['code' => 'store_none', 'level' => 'bad', 'v' => ['name' => 'shop.com'], 'records' => [['A', '@', '23.227.38.65']]]]]]);
$is([str_contains($letters->sent[5]['plain'], '  A  @  23.227.38.65'), str_contains($letters->sent[5]['html'], '>23.227.38.65</td>')], [true, true], 'a message names the records to set');
$is(str_contains($letters->page(W\Words::for('en'), 'S', ['<b>x</b>'], [], 'B', 'https://x.example/?a=1&b="', null, null), '<b>x</b>'), false, 'nothing gets into a message as markup');

// Messages from Shopify.
$hook = static function (string $topic, array $body, ?string $signature = null) use ($web, $secret): int {
    $text = json_encode($body);

    return $web->answer('POST', '/webhooks', [], ['x-shopify-topic' => $topic, 'x-shopify-shop-domain' => 'a.myshopify.com', 'x-shopify-hmac-sha256' => $signature ?? base64_encode(hash_hmac('sha256', $text, $secret, true))], $text)[0];
};
$is([$hook('shop/redact', ['shop_domain' => 'a.myshopify.com'], 'bad'), $store->shop('a.myshopify.com') !== null], [401, true], 'a forged message removes nothing');
$is([$hook('customers/data_request', ['shop_domain' => 'a.myshopify.com']), $hook('customers/redact', ['shop_domain' => 'a.myshopify.com']), $store->shop('a.myshopify.com') !== null], [200, 200, true], 'the two about customers');
$is([$hook('app/uninstalled', ['myshopify_domain' => 'a.myshopify.com']), $store->shop('a.myshopify.com'), $store->domains('a.myshopify.com')], [200, null, []], 'removing the app removes everything');
$is($store->shop('b.myshopify.com') !== null, true, 'and only of that shop');
$is([$hook('shop/redact', ['shop_domain' => 'a.myshopify.com']), $web->answer('GET', '/webhooks', [], [], '')[0]], [200, 405], 'again is fine');

// The daily limit.
$call('open', ['hosts' => ['shop.com']]);
$store->within('a.myshopify.com', 1);
for ($i = 0; $i < 150; $i++) {
    $store->within('a.myshopify.com', 1);
}
$is([$call('look', ['name' => 'shop.com'])[0], $call('look', ['name' => 'shop.com'])[1]['error']], [200, 'often'], 'a shop that asks too often');

echo "$passed checks passed\n";
