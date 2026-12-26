<?php

declare(strict_types=1);

$app = require __DIR__.'/../boot.php';

try {
    $headers = array_change_key_case(getallheaders());
    $headers['authorization'] ??= $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $body = (string) file_get_contents('php://input', length: 1 << 20);
    [$status, $out, $text] = $app->web->answer($_SERVER['REQUEST_METHOD'], parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/', array_filter($_GET, is_string(...)), $headers, $body);
} catch (Throwable $e) {
    error_log('domain-watch: '.$e::class.': '.$e->getMessage().' at '.$e->getFile().':'.$e->getLine());
    [$status, $out, $text] = [500, ['Content-Type' => 'application/json'], '{"error":"failed"}'];
}

http_response_code($status);
header_remove('X-Powered-By');
header('Strict-Transport-Security: max-age=31536000');
foreach ($out as $name => $value) {
    header($name.': '.$value);
}
echo $_SERVER['REQUEST_METHOD'] === 'HEAD' ? '' : $text;
