<?php
// Stands in for ArabyBot's codes API: it checks the signature as the real one does, sends nothing. Every code is 482913.
$body = file_get_contents('php://input'); $f = json_decode($body, true); $h = getallheaders(); $h = array_change_key_case($h);
$db = new PDO('sqlite:/tmp/api.db'); $db->exec('CREATE TABLE IF NOT EXISTS c (id TEXT PRIMARY KEY, phone TEXT, tries INT, used INT)');
function out($s, $a) { http_response_code($s); header('Content-Type: application/json'); echo json_encode($a); exit; }
function no($s, $c, $m = []) { out($s, ['success' => false, 'error_code' => $c] + $m); }
if (($h['x-public-key'] ?? '') !== 'ab_otp_demo') no(401, 'invalid_key');
if (($h['x-signature'] ?? '') !== 'sha256=' . hash_hmac('sha256', $body, 'sk_otp_demo')) no(401, 'bad_signature');
if (substr($_SERVER['REQUEST_URI'], -5) === '/send') {
    file_put_contents('/tmp/sent.log', $f['phone'] . ' ' . $f['lang'] . "\n", FILE_APPEND);
    if (! preg_match('/^[1-9]\d{7,14}$/', $f['phone'])) no(422, 'invalid_phone');
    if (substr($f['phone'], -4) === '0000') no(429, 'cooldown', ['retry_after' => 42]);
    if (substr($f['phone'], -4) === '1111') no(402, 'insufficient_balance');
    if (substr($f['phone'], 0, 3) === '973') no(422, 'country_not_served');
    $id = bin2hex(random_bytes(16)); $db->prepare('INSERT INTO c VALUES (?,?,0,0)')->execute([$id, $f['phone']]);
    out(200, ['success' => true, 'request_id' => $id, 'expires_in' => 300]);
}
$s = $db->prepare('SELECT * FROM c WHERE id = ?'); $s->execute([$f['request_id']]); $c = $s->fetch(PDO::FETCH_ASSOC);
if (! $c) no(404, 'not_found');
if ($c['used']) no(410, 'already_resolved');
$db->prepare('UPDATE c SET tries = tries + 1 WHERE id = ?')->execute([$c['id']]);
if ($c['tries'] + 1 > 5) no(429, 'too_many_attempts');
if ($f['code'] !== '482913') no(401, 'invalid_code', ['attempts_remaining' => 4 - $c['tries']]);
$db->prepare('UPDATE c SET used = 1 WHERE id = ?')->execute([$c['id']]);
out(200, ['success' => true, 'request_id' => $c['id'], 'phone' => $c['phone']]);
