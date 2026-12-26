<?php

/*
 * Stands in for the API, as a real HTTP server: php -S 127.0.0.1:8099 tests/fake-api.php
 *
 * Every request becomes one line of requests.jsonl in the folder FAKE_API. A file answer.json there decides the answer;
 * without it the server behaves like the real one: it checks the key, the signature and the values.
 */

declare(strict_types=1);

$folder = (string) getenv('FAKE_API');
$raw = (string) file_get_contents('php://input');
$body = json_decode($raw, true);
$path = (string) parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH);
$request = ['path' => $path, 'key' => $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['HTTP_X_PUBLIC_KEY'] ?? null, 'body' => $body, 'agent' => $_SERVER['HTTP_USER_AGENT'] ?? null];
file_put_contents("$folder/requests.jsonl", json_encode($request, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

$answer = static function (int $status, array $body): never {
    http_response_code($status);
    header('Content-Type: application/json');
    exit(json_encode($body));
};

if (is_file("$folder/answer.json")) {
    $given = json_decode((string) file_get_contents("$folder/answer.json"), true);
    $answer($given['status'], $given['body']);
}
if (str_starts_with($path, '/wa_otp_api/')) {
    if ($request['key'] !== 'ab_otp_test') {
        $answer(401, ['success' => false, 'error_code' => 'invalid_key', 'message' => 'Unknown key.']);
    }
    if (($_SERVER['HTTP_X_SIGNATURE'] ?? '') !== 'sha256=' . hash_hmac('sha256', $raw, 'sk_otp_test')) {
        $answer(401, ['success' => false, 'error_code' => 'bad_signature', 'message' => 'The signature does not match.']);
    }
    if ($path === '/wa_otp_api/send') {
        $answer(200, ['success' => true, 'request_id' => 'r-1', 'expires_in' => 300]);
    }
    if (($body['code'] ?? '') !== '482913') {
        $answer(401, ['success' => false, 'error_code' => 'invalid_code', 'message' => 'Wrong code.', 'attempts_remaining' => 4]);
    }
    $answer(200, ['success' => true, 'request_id' => 'r-1', 'phone' => '966501234567']);
}
if ($request['key'] !== 'Bearer abk_test') {
    $answer(401, ['success' => false, 'error_code' => 'INVALID_KEY', 'message_en' => 'Unknown key.']);
}
if (preg_match('/[\r\n\t]| {5}/', implode('|', $body['variables'] ?? [])) === 1 || in_array('', $body['variables'] ?? [], true)) {
    $answer(422, ['success' => false, 'error_code' => 'BAD_VALUES', 'message_en' => 'A value is empty or has a line break.']);
}
$answer(200, ['success' => true, 'id' => 512, 'status' => $_SERVER['REQUEST_METHOD'] === 'GET' ? 'delivered' : 'accepted']);
