<?php

// The parts that need no Joomla: php tests/support.php

define('_JEXEC', 1);

foreach (['Color', 'Hours', 'Text', 'Limit'] as $class) {
    require __DIR__ . '/../src/Support/' . $class . '.php';
}

use ArabyBot\Plugin\System\ArabybotChat\Support\Color;
use ArabyBot\Plugin\System\ArabybotChat\Support\Hours;
use ArabyBot\Plugin\System\ArabybotChat\Support\Limit;
use ArabyBot\Plugin\System\ArabybotChat\Support\Text;

$failed = 0;
$done   = 0;

function same(string $what, $expected, $got): void
{
    global $failed, $done;
    $done++;

    if ($expected !== $got) {
        $failed++;
        echo "FAILED $what\n  expected " . json_encode($expected, JSON_UNESCAPED_UNICODE) . "\n  got      " . json_encode($got, JSON_UNESCAPED_UNICODE) . "\n";
    }
}

$at = static fn (string $time) => new DateTimeImmutable($time, new DateTimeZone('Africa/Cairo'));

// 2026-12-24 is a Thursday.
$week = new Hours([1, 2, 3, 4, 7], '09:00', '17:00');
same('open in the hours', ['open' => true, 'next' => null], $week->now($at('2026-12-24 09:00')));
same('before the hours', ['open' => false, 'next' => ['day' => 4, 'time' => '09:00']], $week->now($at('2026-12-24 08:59')));
same('after the hours, before days off', ['open' => false, 'next' => ['day' => 7, 'time' => '09:00']], $week->now($at('2026-12-24 17:00')));
same('on a day off', ['open' => false, 'next' => ['day' => 7, 'time' => '09:00']], $week->now($at('2026-12-25 12:00')));

$night = new Hours([4], '18:00', '02:00');
same('this evening', true, $night->now($at('2026-12-24 23:00'))['open']);
same('last night, after midnight', true, $night->now($at('2026-12-25 01:59'))['open']);
same('after last night', ['open' => false, 'next' => ['day' => 4, 'time' => '18:00']], $night->now($at('2026-12-25 02:00')));

same('days without hours', [true, false], [(new Hours([4], '', ''))->now($at('2026-12-24 03:00'))['open'], (new Hours([4], '', ''))->now($at('2026-12-25 03:00'))['open']]);
same('one of the two hours only', true, (new Hours([4], '09:00', ''))->now($at('2026-12-24 03:00'))['open']);
same('with seconds, as some browsers send', false, (new Hours([4], '09:00:00', '17:00:00'))->now($at('2026-12-24 18:00'))['open']);
same('no day at all', ['open' => false, 'next' => null], (new Hours([], '09:00', '17:00'))->now($at('2026-12-24 12:00')));
same('the same hour twice is the whole day', true, (new Hours([4], '09:00', '09:00'))->now($at('2026-12-24 03:00'))['open']);

same('a number with signs', '201001234567', Text::phone('+20 (100) 123-4567'));
same('a number with 00', '201001234567', Text::phone('0020 100 123 4567'));
same('Arabic digits', '201001234567', Text::phone('+٢٠ ١٠٠ ١٢٣ ٤٥٦٧'));
same('Persian digits', '989123456789', Text::phone('+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹'));
same('a local number', null, Text::phone('0100 123 4567'));
same('words', null, Text::phone('call +20 100 123 4567'));
same('nothing', null, Text::phone(''));
same('several numbers', ['201001234567', '966501234567'], Text::phones("+20 100 123 4567, 0100, +966 50 123 4567\n+201001234567"));
same('one line', 'a b c', Text::line(" a\r\n b\t\tc "));
same('an empty one', '-', Text::line(" \n "));
same('a long one', [700, '…'], [mb_strlen(Text::line(str_repeat('ب', 900))), mb_substr(Text::line(str_repeat('ب', 900)), -1)]);
same('hidden in the log', '2010…567', Text::mask('201001234567'));

same('colors', ['#0b7a4b', '#25d366', '#0b7a4b'], [Color::read(''), Color::read('#25D366'), Color::read('red;}')]);
same('words that can be read', ['#ffffff', '#000000', '#ffffff', '#000000'], array_map([Color::class, 'textOn'], ['#0b7a4b', '#25d366', '#000000', '#ffffff']));

$folder = sys_get_temp_dir() . '/arabybot-chat-' . bin2hex(random_bytes(4));
$limit  = new Limit($folder . '/sent.json', 2);
same('under the limit', ['', ''], [$limit->refuse(), $limit->refuse()]);
same('over the limit', 'The limit of 2 messages an hour is reached.', $limit->refuse());
file_put_contents($folder . '/sent.json', json_encode([time() - 3601, time() - 10]));
same('an hour later', '', $limit->refuse());
file_put_contents($folder . '/sent.json', 'broken');
same('a broken file starts again', '', $limit->refuse());
unlink($folder . '/sent.json');
rmdir($folder);

echo $failed ? "$failed of $done failed\n" : "$done passed\n";
exit($failed ? 1 : 0);
