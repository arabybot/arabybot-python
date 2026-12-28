<?php

/*
 * Power Log: a page on your hosting that shows whether the power is on at your office, and every cut before.
 * A computer with NUT (Network UPS Tools) reports here once a minute; when it falls silent, the page says so.
 * Copyright (c) 2026 ArabyHost (https://arabyhost.com). MIT licence.
 * Guide: https://arabyhost.com/en/guides/power-outage-log-nut/
 */

declare(strict_types=1);

const VERSION = '1.0.0';
const SILENT = 300;          // after five minutes without a report the page says that it does not know
const LONGEST = 20000;       // bytes one report may have
const KEPT = 400 * 86400;    // cuts older than this are dropped

$settings = (is_file(__DIR__.'/config.php') ? require __DIR__.'/config.php' : []) + [
    'secret' => '', 'name' => '', 'language' => 'en', 'timezone' => 'UTC', 'days' => 30, 'view' => '', 'folder' => __DIR__.'/data',
];
date_default_timezone_set(in_array($settings['timezone'], timezone_identifiers_list(), true) ? $settings['timezone'] : 'UTC');

$words = [
    'en' => [
        'on' => 'The power is on', 'out' => 'The power is out', 'silent' => 'No report', 'never' => 'Waiting for the first report',
        'since' => 'since %s', 'heard' => 'Last heard from the computer %s. Its power or its internet is gone.', 'first' => 'Run the reporter on the computer next to the UPS.',
        'battery' => 'Battery', 'left' => 'Time left', 'load' => 'Load', 'today' => 'Today',
        'last' => 'Last %d days', 'without' => 'Without power', 'cuts' => 'Cuts', 'longest' => 'Longest', 'none' => 'No cut was recorded.',
        'began' => 'Began', 'ended' => 'Ended', 'lasted' => 'Lasted', 'now' => 'still out', 'hour' => '%d h', 'minute' => '%d min', 'and' => ' ',
        'lit' => 'Power', 'dark' => 'Cut', 'blank' => 'No report', 'download' => 'Download as CSV', 'made' => 'Open source by ArabyHost', 'updated' => 'Updated %s',
        'strip' => '%s: %s without power', 'title' => 'Power log',
    ],
    'ar' => [
        'on' => 'الكهرباء موجودة', 'out' => 'الكهرباء مقطوعة', 'silent' => 'لا توجد أخبار', 'never' => 'في انتظار أول تقرير',
        'since' => 'منذ %s', 'heard' => 'آخر تقرير من الجهاز وصل %s. انقطعت عنه الكهرباء أو الإنترنت.', 'first' => 'شغّل برنامج الإرسال على الجهاز الموصول بـ UPS.',
        'battery' => 'شحن البطارية', 'left' => 'الوقت المتبقي', 'load' => 'الحِمل', 'today' => 'اليوم',
        'last' => 'آخر %d يومًا', 'without' => 'بلا كهرباء', 'cuts' => 'مرات الانقطاع', 'longest' => 'أطول انقطاع', 'none' => 'لم يُسجّل أي انقطاع.',
        'began' => 'البداية', 'ended' => 'النهاية', 'lasted' => 'المدة', 'now' => 'مستمر', 'hour' => '%d س', 'minute' => '%d د', 'and' => ' ',
        'lit' => 'كهرباء', 'dark' => 'انقطاع', 'blank' => 'بلا تقارير', 'download' => 'تنزيل CSV', 'made' => 'برنامج مفتوح المصدر من عربي هوست', 'updated' => 'آخر تحديث %s',
        'strip' => '%s: بلا كهرباء %s', 'title' => 'سجل الكهرباء',
    ],
    'fr' => [
        'on' => 'Le courant est là', 'out' => 'Coupure de courant', 'silent' => 'Aucune nouvelle', 'never' => 'En attente du premier rapport',
        'since' => 'depuis %s', 'heard' => 'Dernier signe de l’ordinateur : %s. Il n’a plus de courant ou plus d’internet.', 'first' => 'Lancez le programme d’envoi sur l’ordinateur relié à l’onduleur.',
        'battery' => 'Batterie', 'left' => 'Temps restant', 'load' => 'Charge', 'today' => 'Aujourd’hui',
        'last' => '%d derniers jours', 'without' => 'Sans courant', 'cuts' => 'Coupures', 'longest' => 'La plus longue', 'none' => 'Aucune coupure enregistrée.',
        'began' => 'Début', 'ended' => 'Fin', 'lasted' => 'Durée', 'now' => 'en cours', 'hour' => '%d h', 'minute' => '%d min', 'and' => ' ',
        'lit' => 'Courant', 'dark' => 'Coupure', 'blank' => 'Aucun rapport', 'download' => 'Télécharger en CSV', 'made' => 'Logiciel libre d’ArabyHost', 'updated' => 'Mis à jour %s',
        'strip' => '%s : %s sans courant', 'title' => 'Journal du courant',
    ],
];
$language = isset($words[$settings['language']]) ? $settings['language'] : 'en';
$say = $words[$language];

/* ---- the log: one file that a browser cannot read, because it starts by ending ---- */

final class PowerLog
{
    private const GUARD = "<?php http_response_code(404); exit; ?>\n";

    public function __construct(private string $folder) {}

    /** @param callable(array): array $work */
    public function change(callable $work): array
    {
        if (! is_dir($this->folder) && ! @mkdir($this->folder, 0700, true)) {
            throw new RuntimeException('The folder '.$this->folder.' cannot be made.');
        }
        $file = @fopen($this->folder.'/log.php', 'c+');
        if ($file === false) {
            throw new RuntimeException('The log cannot be written in '.$this->folder);
        }
        flock($file, LOCK_EX);
        $log = $work(self::read_($file));
        $text = self::GUARD.json_encode($log, JSON_THROW_ON_ERROR);
        rewind($file);
        fwrite($file, $text);
        ftruncate($file, strlen($text));
        fclose($file);

        return $log;
    }

    public function read(): array
    {
        $file = @fopen($this->folder.'/log.php', 'r');
        if ($file === false) {
            return self::fresh();
        }
        flock($file, LOCK_SH);
        $log = self::read_($file);
        fclose($file);

        return $log;
    }

    private static function read_($file): array
    {
        $log = json_decode(substr((string) stream_get_contents($file), strlen(self::GUARD)), true);

        return (is_array($log) ? $log : []) + self::fresh();
    }

    /** first and seen: the first and the latest report. cuts and gaps: [from, to], and to is null while it lasts. */
    private static function fresh(): array
    {
        return ['first' => null, 'seen' => null, 'reading' => [], 'cuts' => [], 'gaps' => []];
    }
}

/**
 * A report is "status=OL&charge=92&runtime=2280&load=18&now=…" and "changes", one per line: the moment and OB or OL.
 * The computer keeps its changes until they arrive, so a cut that also took the internet away is complete afterwards.
 */
function take(array $log, array $report, int $now): array
{
    $drift = ctype_digit((string) ($report['now'] ?? '')) ? $now - (int) $report['now'] : 0;
    foreach (explode("\n", (string) ($report['changes'] ?? '')) as $line) {
        if (! preg_match('/^(\d{9,11}) (OB|OL)$/', trim($line), $found)) {
            continue;
        }
        $moment = min($now, (int) $found[1] + (abs($drift) > 5 ? $drift : 0));
        $last = count($log['cuts']) - 1;
        $open = $last >= 0 && $log['cuts'][$last][1] === null;
        if ($found[2] === 'OB' && ! $open && ($last < 0 || $moment >= $log['cuts'][$last][1])) {
            $log['cuts'][] = [$moment, null];
        } elseif ($found[2] === 'OL' && $open) {
            $log['cuts'][$last][1] = max($log['cuts'][$last][0], $moment);
        }
    }
    if ($log['seen'] !== null && $now - $log['seen'] > SILENT) {
        $log['gaps'][] = [$log['seen'], $now];
    }
    $log['first'] ??= $now;
    $log['seen'] = $now;
    $log['reading'] = ['status' => preg_replace('/[^A-Z ]/', '', substr((string) ($report['status'] ?? ''), 0, 60))];
    foreach (['charge', 'runtime', 'load'] as $name) {
        if (is_numeric($report[$name] ?? null) && $report[$name] >= 0) {
            $log['reading'][$name] = (int) round((float) $report[$name]);
        }
    }
    foreach (['cuts', 'gaps'] as $kind) {
        $log[$kind] = array_values(array_filter($log[$kind], fn ($x) => $x[1] === null || $x[1] > $now - KEPT));
    }

    return $log;
}

/* ---- what the page shows ---- */

/** The parts of [from, to] that lie in [start, end]. */
function within(array $spans, int $start, int $end): array
{
    $parts = [];
    foreach ($spans as [$from, $to]) {
        $a = max($from, $start);
        $b = min($to ?? $end, $end);
        if ($b > $a) {
            $parts[] = [$a, $b];
        }
    }

    return $parts;
}

function seconds(array $spans): int
{
    return array_sum(array_map(fn ($x) => $x[1] - $x[0], $spans));
}

function lasting(int $seconds, array $say): string
{
    $minutes = $seconds > 0 ? max(1, (int) round($seconds / 60)) : 0;
    $parts = $minutes >= 60 ? [sprintf($say['hour'], intdiv($minutes, 60))] : [];
    if ($minutes % 60 || ! $parts) {
        $parts[] = sprintf($say['minute'], $minutes % 60);
    }

    return implode($say['and'], $parts);
}

function moment(int $time, int $now): string
{
    return date(date('Y-m-d', $time) === date('Y-m-d', $now) ? 'H:i' : 'Y-m-d H:i', $time);
}

function h(string $text): string
{
    return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

$store = new PowerLog($settings['folder']);
$now = defined('POWER_LOG_NOW') ? POWER_LOG_NOW : time();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: no-store');
    if (strlen((string) $settings['secret']) < 16) {
        http_response_code(503);
        exit("Write a secret of 16 characters or more in config.php.\n");
    }
    if (! hash_equals((string) $settings['secret'], (string) ($_SERVER['HTTP_X_POWER_KEY'] ?? ''))) {
        http_response_code(403);
        exit("The secret is not the one in config.php.\n");
    }
    if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > LONGEST) {
        http_response_code(413);
        exit("Too long.\n");
    }
    try {
        $store->change(fn (array $log) => take($log, $_POST, $now));
    } catch (RuntimeException $problem) {
        http_response_code(500);
        exit($problem->getMessage()."\n");
    }
    exit("ok\n");
}

// With a view key in config.php the page opens only at its full address, …/power/?k=<the key>.
$view = (string) $settings['view'];
if ($view !== '' && ! hash_equals($view, is_string($_GET['k'] ?? null) ? $_GET['k'] : '')) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    exit("Nothing here.\n");
}

$log = $store->read();

if (isset($_GET['csv'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="power-log.csv"');
    echo "began,ended,minutes\r\n";
    foreach ($log['cuts'] as [$from, $to]) {
        echo date('Y-m-d H:i:s', $from), ',', $to ? date('Y-m-d H:i:s', $to) : '', ',', $to ? round(($to - $from) / 60, 1) : '', "\r\n";
    }
    exit;
}

$days = max(7, min(90, (int) $settings['days']));
$open = $log['cuts'] && end($log['cuts'])[1] === null ? end($log['cuts']) : null;
$silent = $log['seen'] !== null && $now - $log['seen'] > SILENT;
$state = $log['seen'] === null ? 'never' : ($silent ? 'silent' : ($open ? 'out' : 'on'));
$gaps = $silent ? [...$log['gaps'], [$log['seen'], null]] : $log['gaps'];
if ($log['first'] !== null) {
    array_unshift($gaps, [0, $log['first']]);
}
$start = strtotime('-'.($days - 1).' days', strtotime('today', $now));
$recent = within($log['cuts'], $start, $now);
$longest = $recent ? max(array_map(fn ($x) => $x[1] - $x[0], $recent)) : 0;
$reading = $silent ? [] : $log['reading'];
$name = trim((string) $settings['name']) ?: $say['title'];

$rows = [];
for ($i = 0; $i < $days; $i++) {
    $from = strtotime('-'.$i.' days', strtotime('today', $now));
    $to = strtotime('+1 day', $from);
    $length = $to - $from;
    $until = min($to, $now);
    $dark = within($log['cuts'], $from, $until);
    $bars = '';
    foreach (['g' => within($gaps, $from, $until), 'd' => $dark] as $class => $parts) {
        foreach ($parts as [$a, $b]) {
            $bars .= sprintf('<i class="%s" style="inset-inline-start:%.3f%%;width:%.3f%%"></i>', $class, 100 * ($a - $from) / $length, max(0.35, 100 * ($b - $a) / $length));
        }
    }
    if ($until < $to) {
        $bars .= sprintf('<i class="f" style="inset-inline-start:%.3f%%;width:%.3f%%"></i>', 100 * ($until - $from) / $length, 100 * ($to - $until) / $length);
    }
    $rows[] = ['label' => $i === 0 ? $say['today'] : date('m-d', $from), 'bars' => $bars, 'dark' => seconds($dark), 'date' => date('Y-m-d', $from)];
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
?>
<!doctype html>
<html lang="<?= $language ?>" dir="<?= $language === 'ar' ? 'rtl' : 'ltr' ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="60">
<meta name="robots" content="noindex">
<title><?= h($say[$state].', '.$name) ?></title>
<link rel="icon" href="data:image/svg+xml,<?= rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="'.['on' => '#f2b632', 'out' => '#1d2733', 'silent' => '#9aa5ae', 'never' => '#9aa5ae'][$state].'"/></svg>') ?>">
<style>
:root{--paper:#f6f7f5;--ink:#1d2733;--quiet:#5b6772;--line:#dcdfdc;--lit:#ffd873;--lit-edge:#e9b93a;--dark:#1d2733;--blank:#c9ced1}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:1rem/1.6 system-ui,"Segoe UI",Roboto,Tahoma,sans-serif}
main{max-width:60rem;margin:0 auto;padding:clamp(1rem,4vw,3rem) clamp(1rem,4vw,2rem)}
h1{font-size:1rem;font-weight:600;margin:0 0 .75rem;color:var(--quiet)}
.state{display:grid;grid-template-columns:auto 1fr;gap:clamp(1rem,3vw,1.75rem);align-items:center;padding:clamp(1.1rem,3vw,2rem);border-radius:.6rem;background:var(--lit);color:var(--ink)}
.state.out{background:var(--dark);color:#fff}
.state.silent,.state.never{background:#e6e9ea}
.window{display:grid;grid-template-columns:1fr 1fr;gap:4px;width:clamp(3.4rem,12vw,5.2rem);aspect-ratio:4/5;padding:5px;background:var(--ink);border-radius:3px}
.window b{background:#fff3cf}
.out .window{background:#4c5966}.out .window b{background:#141b24}
.silent .window b,.never .window b{background:#aeb6bb}
.state strong{display:block;font-size:clamp(1.6rem,5.5vw,2.7rem);line-height:1.2;font-weight:700;text-wrap:balance}
.state p{margin:.35rem 0 0;font-size:1.05rem}
.now{display:flex;flex-wrap:wrap;gap:.35rem 1.75rem;margin:1rem 0 0;padding:0}
.now div{display:flex;gap:.5rem;align-items:baseline}
dt{color:var(--quiet)}dd{margin:0;font-weight:700}
h2{font-size:1.2rem;margin:2.6rem 0 .3rem}
.sum{margin:0 0 1.1rem;display:flex;flex-wrap:wrap;gap:.25rem 1.5rem;color:var(--quiet)}
.sum b{color:var(--ink)}
bdi{unicode-bidi:isolate}
.day{display:grid;grid-template-columns:3.6rem 1fr 5.4rem;gap:.75rem;align-items:center;height:1.55rem;font-variant-numeric:tabular-nums;font-size:.9rem}
.day span:first-child{color:var(--quiet)}
.day span:last-child{text-align:end}
.strip{position:relative;height:1.05rem;background:var(--lit);overflow:hidden;border-radius:2px}
.strip i{position:absolute;top:0;bottom:0}
.d{background:var(--dark)}
.g{background:var(--blank)}
.f{background:var(--paper);box-shadow:inset 0 0 0 1px var(--line)}
.hours{display:grid;grid-template-columns:3.6rem 1fr 5.4rem;gap:.75rem;font-size:.78rem;color:var(--quiet)}
.hours div{display:flex;justify-content:space-between}
.key{display:flex;gap:1.2rem;margin:.8rem 0 0;font-size:.85rem;color:var(--quiet);padding:0;list-style:none}
.key li{display:flex;gap:.45rem;align-items:center}
.key i{width:1.1rem;height:.8rem;border-radius:2px}
.key .l{background:var(--lit);box-shadow:inset 0 0 0 1px var(--lit-edge)}
table{border-collapse:collapse;width:100%;margin-top:1.6rem;font-variant-numeric:tabular-nums}
th,td{text-align:start;padding:.5rem .75rem .5rem 0;border-top:1px solid var(--line)}
th{font-weight:600;color:var(--quiet);border-top:0;font-size:.9rem}
footer{margin-top:2.4rem;padding-top:1rem;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:.4rem 1.5rem;font-size:.9rem;color:var(--quiet)}
a{color:inherit}
a:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
@media(max-width:34rem){.day,.hours{grid-template-columns:2.9rem 1fr 4.3rem;gap:.5rem}.day{font-size:.82rem}}
@media(prefers-color-scheme:dark){:root{--paper:#12181f;--ink:#eef1f2;--quiet:#a3afb8;--line:#2b3640;--dark:#000;--lit:#d9a92f;--lit-edge:#d9a92f;--blank:#46525c}.state{color:#17202a}.state.out{background:#000;box-shadow:inset 0 0 0 1px #3a4651}.state.silent,.state.never{background:#2b3640;color:#eef1f2}.window{background:#17202a}}
</style>
</head>
<body>
<main>
<h1><?= h($name) ?></h1>
<section class="state <?= $state ?>">
<div class="window" aria-hidden="true"><b></b><b></b><b></b><b></b></div>
<div>
<strong><?= h($say[$state]) ?></strong>
<?php if ($state === 'out') { ?>
<p><?= sprintf(h($say['since']), '<bdi>'.moment($open[0], $now).'</bdi>') ?><?= $language === 'ar' ? '،' : ',' ?> <bdi><?= h(lasting($now - $open[0], $say)) ?></bdi></p>
<?php } elseif ($state === 'on' && $log['cuts']) { ?>
<p><?= sprintf(h($say['since']), '<bdi>'.moment(end($log['cuts'])[1], $now).'</bdi>') ?></p>
<?php } elseif ($state === 'silent') { ?>
<p><?= sprintf(h($say['heard']), '<bdi>'.moment($log['seen'], $now).'</bdi>') ?></p>
<?php } elseif ($state === 'never') { ?>
<p><?= h($say['first']) ?></p>
<?php } ?>
</div>
</section>
<?php if (array_intersect_key($reading, ['charge' => 1, 'runtime' => 1, 'load' => 1])) { ?>
<dl class="now">
<?php if (isset($reading['charge'])) { ?><div><dt><?= h($say['battery']) ?></dt><dd><bdi><?= $reading['charge'] ?>%</bdi></dd></div><?php } ?>
<?php if (! empty($reading['runtime'])) { ?><div><dt><?= h($say['left']) ?></dt><dd><bdi><?= h(lasting($reading['runtime'], $say)) ?></bdi></dd></div><?php } ?>
<?php if (isset($reading['load'])) { ?><div><dt><?= h($say['load']) ?></dt><dd><bdi><?= $reading['load'] ?>%</bdi></dd></div><?php } ?>
</dl>
<?php } ?>
<h2><?= h(sprintf($say['last'], $days)) ?></h2>
<?php if ($recent) { ?>
<p class="sum"><span><?= h($say['without']) ?> <b><bdi><?= h(lasting(seconds($recent), $say)) ?></bdi></b></span><span><?= h($say['cuts']) ?> <b><?= count($recent) ?></b></span><span><?= h($say['longest']) ?> <b><bdi><?= h(lasting($longest, $say)) ?></bdi></b></span></p>
<?php } else { ?>
<p class="sum"><?= h($say['none']) ?></p>
<?php } ?>
<div class="hours" aria-hidden="true"><span></span><div><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div><span></span></div>
<?php foreach ($rows as $row) { ?>
<div class="day"><span><?= h($row['label']) ?></span><div class="strip" role="img" aria-label="<?= h(sprintf($say['strip'], $row['date'], lasting($row['dark'], $say))) ?>"><?= $row['bars'] ?></div><span><?= $row['dark'] ? h(lasting($row['dark'], $say)) : '' ?></span></div>
<?php } ?>
<ul class="key"><li><i class="l"></i><?= h($say['lit']) ?></li><li><i class="d"></i><?= h($say['dark']) ?></li><li><i class="g"></i><?= h($say['blank']) ?></li></ul>
<?php if ($recent) { ?>
<table>
<tr><th><?= h($say['began']) ?></th><th><?= h($say['ended']) ?></th><th><?= h($say['lasted']) ?></th></tr>
<?php foreach (array_slice(array_reverse(array_filter($log['cuts'], fn ($x) => $x[1] === null || $x[1] > $start)), 0, 20) as [$from, $to]) { ?>
<tr><td><bdi><?= date('Y-m-d H:i', $from) ?></bdi></td><td><?= $to ? '<bdi>'.moment($to, $from).'</bdi>' : h($say['now']) ?></td><td><bdi><?= h(lasting(($to ?? $now) - $from, $say)) ?></bdi></td></tr>
<?php } ?>
</table>
<?php } ?>
<footer><span><?= sprintf(h($say['updated']), '<bdi>'.date('H:i', $now).'</bdi>') ?></span><?php if ($log['cuts']) { ?><a href="?csv=1<?= $view === '' ? '' : '&amp;k='.h(rawurlencode($view)) ?>"><?= h($say['download']) ?></a><?php } ?><a href="https://arabyhost.com<?= $language === 'ar' ? '' : '/en' ?>/guides/power-outage-log-nut/"><?= h($say['made']) ?></a></footer>
</main>
</body>
</html>
