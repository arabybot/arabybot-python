<?php

/* Stands in for the codes API: checks the key and the signature as the real one does. */

declare(strict_types=1);

$body = (string) file_get_contents('php://input');
$sent = (array) json_decode($body, true);
$right = ($_SERVER['HTTP_X_PUBLIC_KEY'] ?? '') === 'ab_otp_test'
    && ($_SERVER['HTTP_X_SIGNATURE'] ?? '') === 'sha256=' . hash_hmac('sha256', $body, 'sk_otp_test');
[$status, $answer] = match (true) {
    ! $right => [401, ['success' => false, 'error_code' => 'invalid_key']],
    $_SERVER['REQUEST_URI'] === '/wa_otp_api/send' => [200, ['success' => true, 'request_id' => 'r-' . ($sent['phone'] ?? '') . '-' . ($sent['lang'] ?? ''), 'expires_in' => 300]],
    $_SERVER['REQUEST_URI'] === '/wa_otp_api/verify' && ($sent['code'] ?? '') === '482913' => [200, ['success' => true, 'request_id' => $sent['request_id'] ?? '', 'phone' => '201001234567']],
    default => [401, ['success' => false, 'error_code' => 'invalid_code', 'attempts_remaining' => 4]],
};
http_response_code($status);
header('Content-Type: application/json');
echo json_encode($answer);
