<?php
// A stand-in for the two services, run with: php -S 127.0.0.1:PORT tests/api.php
// Akismet's answers follow https://akismet.com/openapi.yaml and the pages under https://akismet.com/developers/detailed-docs/ (read on 28 December 2026).
// ArabyBot's answers follow the documentation of its send API.
$log = getenv('STANDIN_LOG');
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$raw = file_get_contents('php://input');
file_put_contents($log, json_encode(['path' => $path, 'type' => $_SERVER['CONTENT_TYPE'] ?? '', 'agent' => $_SERVER['HTTP_USER_AGENT'] ?? '', 'auth' => $_SERVER['HTTP_AUTHORIZATION'] ?? '',
    'post' => $_POST, 'json' => json_decode($raw, true)], JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

if (strpos($path, '/1.1/') === 0) {
    header('Content-Type: text/plain; charset=utf-8');
    if (is_file($log . '.down')) {
        http_response_code(503);
        exit('Service Unavailable');
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_POST['api_key'] ?? '') !== 'goodkey12345') {
        exit('invalid');
    }
    if (!preg_match('~^https?://~', $_POST['blog'] ?? '')) {
        header('X-akismet-debug-help: We were unable to parse your blog URI');
        exit('invalid');
    }
    if ($path === '/1.1/verify-key') {
        exit('valid');
    }
    if (empty($_POST['user_ip'])) {
        header('X-akismet-debug-help: Empty "user_ip" value');
        exit('invalid');
    }
    if ($path === '/1.1/submit-spam' || $path === '/1.1/submit-ham') {
        exit('Thanks for making the web a better place.');
    }
    $text = $_POST['comment_content'] ?? '';
    if (strpos($text, 'casino') !== false || ($_POST['comment_author'] ?? '') === 'akismet-guaranteed-spam' || ($_POST['company_fax'] ?? '') !== '') {
        exit('true');
    }
    if (strpos($text, 'blatant') !== false) {
        header('X-akismet-pro-tip: discard');
        exit('true');
    }
    if (strpos($text, 'look twice') !== false) {
        if (($_POST['recheck_reason'] ?? '') === 'recheck') {
            exit(strpos($text, 'then spam') !== false ? 'true' : 'false');
        }
        header('X-akismet-recheck-after: 1');
        exit('false');
    }
    exit('false');
}

header('Content-Type: application/json');
$j = json_decode($raw, true);
if (($_SERVER['HTTP_AUTHORIZATION'] ?? '') !== 'Bearer abk_test') {
    http_response_code(401);
    exit(json_encode(['success' => false, 'error_code' => 'UNAUTHORIZED', 'message_en' => 'The key is not valid.']));
}
$busy = $log . '.busy';
if (is_file($busy)) {
    unlink($busy);
    http_response_code(429);
    exit(json_encode(['success' => false, 'error_code' => 'RATE_LIMITED', 'message_en' => 'Slow down.']));
}
if (is_file($log . '.unsure')) {
    http_response_code(202);
    exit(json_encode(['success' => false, 'error_code' => 'UNCERTAIN', 'message_en' => 'We do not know whether it was sent. Do not send it again.']));
}
foreach ($j['variables'] ?? [] as $v) {
    if (preg_match('/[\n\t]| {5}/', $v)) {
        http_response_code(422);
        exit(json_encode(['success' => false, 'error_code' => 'BAD_VARIABLE', 'message_en' => 'A variable cannot hold line breaks.']));
    }
}
echo json_encode(['success' => true, 'id' => 1, 'message_id' => 'wamid.test', 'status' => 'accepted', 'to' => $j['to'] ?? '']);
