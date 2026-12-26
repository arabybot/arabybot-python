<?php

/** Run by cron every six hours: looks at every domain whose owner asked for alerts, and writes when something needs them. */

declare(strict_types=1);

use ArabyHost\DomainWatch\News;
use ArabyHost\DomainWatch\Words;

if (PHP_SAPI !== 'cli') {
    exit(1);
}
$app = require __DIR__.'/../boot.php';
$lock = fopen(sys_get_temp_dir().'/domain-watch-'.substr(md5(__DIR__), 0, 8).'.lock', 'c');
if ($lock === false || ! flock($lock, LOCK_EX | LOCK_NB)) {
    exit(0);
}
$looked = $written = $failed = 0;
foreach ($app->store->watched() as $shop) {
    try {
        $words = Words::for($shop['language'] ?: $shop['locale']);
        $news = $told = [];
        foreach ($app->store->domains($shop['shop']) as $domain) {
            $result = $app->checks->look($domain['name'], (bool) $domain['in_store'], $domain['own_date']);
            // A registry that is silent today said the date before.
            if ($result['ends'] === null && ($domain['result']['ends'] ?? null) !== null && $result['groups']['registration'][0]['code'] === 'no_answer') {
                $result['ends'] = $domain['result']['ends'];
                $result['days'] = $app->checks::days($result['ends']);
            }
            $app->store->result($shop['shop'], $domain['name'], $result);
            [$some, $told[$domain['name']]] = News::compare($domain['name'], $result, $domain['told']);
            if ($some !== []) {
                $news[$domain['name']] = $some;
            }
            $looked++;
            usleep(200000);
        }
        if ($news !== []) {
            $app->letters->news($shop, $words, $news);
            $written++;
        }
        // Only now: a message the mail server refused is written again next time.
        foreach ($told as $name => $what) {
            $app->store->told($shop['shop'], $name, $what);
        }
    } catch (Throwable $e) {
        $failed++;
        fwrite(STDERR, date('c').' '.$shop['shop'].' '.$e::class.': '.$e->getMessage()."\n");
    }
}
echo date('c')." domains looked at: $looked, messages: $written, failed: $failed\n";
exit($failed > 0 ? 1 : 0);
