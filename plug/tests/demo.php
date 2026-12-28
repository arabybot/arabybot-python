<?php

// php tests/demo.php <folder> [name] [language] [timezone]: fills a log with a made-up month, for pictures and for the public demo.
[$folder, $now] = [$argv[1], (int) ($argv[2] ?? time())];
mt_srand(7);
$cuts = [];
for ($day = 29; $day >= 1; $day--) {
    $midnight = strtotime("-$day days", strtotime('today', $now));
    $hour = [3, 14, 15, 17, 20, 21][mt_rand(0, 5)];
    if (mt_rand(0, 9) < 7) {
        $from = $midnight + $hour * 3600 + mt_rand(0, 3000);
        $cuts[] = [$from, $from + mt_rand(12, 118) * 60];
    }
    if (mt_rand(0, 9) < 2) {
        $from = $midnight + 23 * 3600 + mt_rand(0, 1500);
        $cuts[] = [$from, $from + mt_rand(5, 40) * 60];
    }
}
$cuts[] = [strtotime('today 03:12', $now), strtotime('today 04:09', $now)];
$first = strtotime('-27 days 11:20', strtotime('today', $now));
$cuts = array_values(array_filter($cuts, fn ($x) => $x[0] > $first));
$out = ($argv[3] ?? '') === 'out';
if ($out) {
    $cuts[] = [$now - 47 * 60, null];
}
$gap = $cuts[count($cuts) - 6];
is_dir($folder) || mkdir($folder, 0700, true);
file_put_contents($folder.'/log.php', "<?php http_response_code(404); exit; ?>\n".json_encode([
    'first' => $first, 'seen' => $now - 20, 'reading' => $out ? ['status' => 'OB DISCHRG', 'charge' => 58, 'runtime' => 1680, 'load' => 21] : ['status' => 'OL', 'charge' => 100, 'runtime' => 3420, 'load' => 18],
    'cuts' => $cuts, 'gaps' => [[$gap[0] + 900, $gap[1] + 240]],
]));
