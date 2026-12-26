<?php

/**
 * The app with an invented world behind it, to look at its pages in a browser:
 *   php -S 127.0.0.1:8080 -t public tests/server.php
 * No name is looked up and no message is sent. Messages are written into the folder TRIAL_OUT.
 */

declare(strict_types=1);

use ArabyHost\DomainWatch as W;

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (in_array($path, ['/app.js', '/app.css'], true)) {
    return false;
}
require __DIR__.'/fakes.php';
$out = getenv('TRIAL_OUT') ?: sys_get_temp_dir().'/domain-watch-trial';
is_dir($out) || mkdir($out, 0700, true);

$in = static fn (int $days): string => gmdate('Y-m-d', time() + $days * 86400);
$net = new FakeNet;
$net->web['https://data.iana.org/rdap/dns.json'] = [200, json_encode(['services' => [[['com', 'net', 'org', 'shop'], ['https://r.example/']]]])];
foreach (['example.com' => 341, 'example.net' => 12, 'example.org' => 95, 'example.shop' => 210] as $name => $days) {
    $net->web['https://r.example/domain/'.$name] = [200, json_encode(['objectClassName' => 'domain', 'status' => ['active'], 'events' => [['eventAction' => 'expiration', 'eventDate' => $in($days).'T09:00:00Z']], 'entities' => [['roles' => ['registrar'], 'vcardArray' => ['vcard', [['fn', [], 'text', 'Example Registrar']]]]]])];
    $net->dns += [
        $name.' '.DNS_A => [['ip' => '23.227.38.65']], 'www.'.$name.' '.DNS_A => [['ip' => '23.227.38.74']], 'www.'.$name.' '.DNS_CNAME => [['target' => 'shops.myshopify.com']],
        $name.' '.DNS_MX => [['target' => 'mx1.mail.example']], $name.' '.DNS_TXT => [['entries' => ['v=spf1 include:mail.example ~all']]], '_dmarc.'.$name.' '.DNS_TXT => [['entries' => ['v=DMARC1; p=none;']]],
        $name.' '.DNS_NS => [['target' => 'ns1.dns.example'], ['target' => 'ns2.dns.example']],
    ];
}
$net->dns['mail.example '.DNS_TXT] = [['entries' => ['v=spf1 ip4:192.0.2.0/24 -all']]];
// One store with trouble: an old address left behind, no record for www, no DMARC.
$net->dns['example.shop '.DNS_A] = [['ip' => '23.227.38.65'], ['ip' => '198.51.100.20']];
$net->dns['www.example.shop '.DNS_A] = [];
$net->dns['www.example.shop '.DNS_CNAME] = [];
$net->dns['_dmarc.example.shop '.DNS_TXT] = [];
$net->dns['example.org '.DNS_TXT] = [];
$net->cert['example.org'] = ['trusted' => false, 'late' => false, 'cert' => ['validTo_time_t' => time() - 3 * 86400, 'issuer' => ['O' => 'Example CA'], 'extensions' => ['subjectAltName' => 'DNS:example.org']]];
$net->dns['example.eg '.DNS_A] = [['ip' => '192.0.2.10']];

$letters = new class(new W\Links('http://127.0.0.1:8080', 'trial'), 'alerts@example.com', 'domain-watch') extends W\Letters
{
    public string $out = '';

    protected function hand(string $to, string $subject, string $plain, string $html, ?string $stop): void
    {
        $n = count(glob($this->out.'/letter-*.json')) + 1;
        file_put_contents($this->out."/letter-$n.json", json_encode(compact('to', 'subject', 'plain', 'html', 'stop'), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
    }
};
$letters->out = $out;
$store = new W\Store($out.'/trial.sqlite');
$shopify = new FakeShopify('trial', 'trial-secret');
$shopify->user = ['email' => 'owner@example.com', 'email_verified' => true];
$checks = new W\Checks($net, new W\Registry($net, $store));
$config = ['client_id' => 'trial', 'links' => ['help' => ['en' => 'https://example.com/help'], 'privacy' => 'https://example.com/privacy']];
if ($path === '/trial/news') {
    $row = $store->shop($_GET['shop']);
    $words = W\Words::for($row['language'] ?: $row['locale']);
    $news = [];
    foreach ($store->domains($row['shop']) as $domain) {
        $seen = $checks->look($domain['name'], (bool) $domain['in_store'], null);
        [, $told] = W\News::compare($domain['name'], $seen, null);
        [$one, $told] = W\News::compare($domain['name'], $seen, $told === null ? null : ['step' => null] + $told);
        $one === [] || $news[$domain['name']] = $one;
    }
    $letters->news($row, $words, $news);
    echo 'ok';

    return true;
}
// A slow network is part of the picture.
$path === '/api/look' && usleep(400_000);
$headers = array_change_key_case(getallheaders());
[$status, $give, $text] = (new W\App($config, $store, $shopify, $checks, new W\Links('http://127.0.0.1:8080', 'trial'), $letters))->answer($_SERVER['REQUEST_METHOD'], $path, array_filter($_GET, is_string(...)), $headers, (string) file_get_contents('php://input'));
http_response_code($status);
foreach ($give as $name => $value) {
    header($name.': '.$value);
}
echo $text;

return true;
