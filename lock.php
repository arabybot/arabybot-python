<?php
$db = new PDO('sqlite:'.$argv[1].'/database/database.sqlite');
$n = 0;
foreach (['cache_locks', 'cache'] as $t) foreach ($db->query("select * from $t") as $r) {
    if (!str_contains($r['key'], 'schedule')) continue;
    $n++; printf("LOCK in %s, %s..., %.1f minutes left ", $t, substr($r['key'], 0, 40), ($r['expiration'] - time()) / 60);
}
echo $n ? '' : 'no lock left';
