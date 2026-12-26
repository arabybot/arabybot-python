<?php

/* Stands in for the API: keeps the request in the file FAKE_API and accepts the message. */

declare(strict_types=1);

file_put_contents((string) getenv('FAKE_API'), json_encode([
    'path' => $_SERVER['REQUEST_URI'],
    'key' => $_SERVER['HTTP_AUTHORIZATION'] ?? null,
    'body' => json_decode((string) file_get_contents('php://input'), true),
]));
header('Content-Type: application/json');
echo '{"success":true,"id":512,"status":"accepted"}';
