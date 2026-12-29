<?php
// A visitor with a cookie jar walks through the pages. php try.php http://127.0.0.1:8080
$U = $argv[1]; $pdo = new PDO('mysql:host=127.0.0.1;dbname=my_site;charset=utf8mb4', 'root', 'root'); $n = 0; $bad = 0;
class V { public $jar; public $last = ''; public $head = '';
    function __construct() { $this->jar = tempnam('/tmp', 'j'); }
    function go($p, $post = null) { global $U; $c = curl_init("$U/$p"); curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIEJAR => $this->jar, CURLOPT_COOKIEFILE => $this->jar]);
        if ($post !== null) { $post += ['form' => preg_match('/name="form" value="(\w+)"/', $this->last, $m) ? $m[1] : '']; curl_setopt($c, CURLOPT_POSTFIELDS, http_build_query($post)); }
        $r = curl_exec($c); $s = curl_getinfo($c, CURLINFO_HEADER_SIZE); $this->head = substr($r, 0, $s); $b = substr($r, $s); if (strpos($b, 'name="form"')) $this->last = $b; unset($c); return $b; } }
function ok($what, $is) { global $n, $bad; $n++; if (! $is) { $bad++; echo "  FAILED: $what\n"; } }
function fresh() { global $pdo; $pdo->exec('DELETE FROM code_requests'); }
$sent = fn () => trim((string) @array_slice(file('/tmp/sent.log'), -1)[0]);
$v = new V; $h = $v->go('login.php'); ok('the page opens', strpos($h, 'أرسل الكود على واتساب') !== false); ok('cookie is HttpOnly and Lax', stripos($v->head, 'HttpOnly') && stripos($v->head, 'SameSite=Lax'));
$v->go('account.php'); ok('a page behind the login sends him back', strpos($v->head, 'Location: login.php') !== false);
$h = $v->go('login.php', ['phone' => '٠١٠٠ ١٢٣ ٤٥٦٧']); ok('Arabic digits, local number', $sent() === '201001234567 ar'); ok('asks for the code', strpos($h, 'name="code"') !== false);
$h = $v->go('login.php', ['code' => '111111']); ok('a wrong code', strpos($h, 'الكود غير صحيح') !== false && strpos($h, 'name="code"') !== false);
$h = $v->go('login.php', ['code' => '٤٨٢ ٩١٣']); ok('the right code in Arabic digits', strpos($v->head, 'Location: account.php') !== false); ok('a new session id at sign-in', stripos($v->head, 'Set-Cookie') !== false);
ok('signed in with the number that got the code', $v->go('account.php') === '+201001234567');
$id = $pdo->query('SELECT id FROM users')->fetchColumn(); fresh();
$w = new V; $w->go('login.php'); $w->go('login.php', ['phone' => '+20 100 123 4567']); ok('the same number in another form', $sent() === '201001234567 ar'); $w->go('login.php', ['code' => '482913']); $w->go('account.php');
ok('the same person comes back to the same account', (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn() === 1);
$x = new V; $x->go('login.php'); $x->go('login.php', ['phone' => '966501234567']); $x->go('login.php', ['code' => '482913', 'phone_number' => '201001234567']); ok('a number slipped in by the browser changes nothing', $x->go('account.php') === '+966501234567');
$y = new V; $y->go('login.php'); $h = $y->go('login.php', ['phone' => '123']); ok('a bad number', strpos($h, 'راجع رقم الهاتف') !== false); fresh();
$h = $y->go('login.php', ['phone' => '97333333333']); ok('a country with no codes', strpos($h, 'هذه الدولة') !== false);
$h = $y->go('login.php', ['phone' => '201000001111']); ok('an empty balance is not told to the visitor', strpos($h, 'تعذّر إرسال الكود') !== false && strpos($h, 'balance') === false);
$h = $y->go('login.php', ['phone' => '201000000000']); ok('too soon', strpos($h, 'انتظر قليلًا') !== false); fresh();
$y->go('login.php', ['phone' => '201001112223']); $h = $y->go('login.php', ['other' => '1', 'code' => '']); ok('another number', strpos($h, 'name="phone"') !== false); fresh();
$y->go('login.php', ['phone' => '201001112223']); for ($i = 0; $i < 6; $i++) $h = $y->go('login.php', ['code' => '000000']); ok('after five tries he starts again', strpos($h, 'انتهت صلاحية الكود') !== false && strpos($h, 'name="phone"') !== false);
$h = $y->go('login.php', ['phone' => '201001112223', 'form' => 'x']); ok('a form from another site is refused', strpos($h, 'انتهت صلاحية الصفحة') !== false); fresh();
$before = count(file('/tmp/sent.log')); $z = new V; $z->go('login.php'); for ($i = 0; $i < 6; $i++) { $h = $z->go('login.php', ['phone' => '20100111222' . $i]); $z->go('login.php', ['other' => '1']); } ok('the sixth request from one address costs nothing', count(file('/tmp/sent.log')) - $before === 5 && strpos($h, 'انتظر قليلًا') !== false); fresh();
$h = $z->go('login.php', ['phone' => ['a']]); ok('a list instead of a number breaks nothing', strpos($h, 'name="phone"') !== false && stripos($h, 'warning') === false && stripos($h, 'fatal') === false);
$h = $z->go('login.php', ['phone' => '"><script>x</script>']); ok('no text of his comes back in the page', strpos($h, '<script>') === false);
echo $bad ? "$bad of $n FAILED\n" : "all $n checks pass\n"; exit($bad ? 1 : 0);
