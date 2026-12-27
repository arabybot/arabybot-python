// amount-php.mjs: 4,000 amounts, the same words as the PHP version whose 21 moneys were checked by hand
import { execFileSync } from 'node:child_process'; import { words, known } from '../ab/bin/amount.js';
let seed = 7; const any = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const list = Array.from({ length: 4000 }, (_, i) => [i < 130 ? i : any(10 ** (1 + any(9))), any(3) ? '' : String(any(1000)), any(8) ? known[any(known.length)] : null]);
const php = `require '/root/ah-growth-20261222/night17/a/webex/app/ab/src/Amount.php'; foreach (json_decode(stream_get_contents(STDIN)) as $a) echo Rooms\\Amount::words((string) $a[0], $a[1], $a[2]), "\\n";`;
const said = execFileSync('/opt/cpanel/ea-php85/root/usr/bin/php', ['-r', php], { input: JSON.stringify(list), maxBuffer: 1e8 }).toString().trimEnd().split('\n');
const bad = list.filter(([whole, coins, money], i) => words({ whole, coins, money }) !== said[i]); console.log(list.length - bad.length, 'same', bad.length, 'different', bad[0] ?? '');
