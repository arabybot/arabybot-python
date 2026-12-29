<?php
// whatsapp-otp.php: the call to ArabyBot. PHP 7.4 or newer with curl, nothing to install.

function arabybot(string $path, array $fields): array
{
    $body = json_encode($fields);
    $curl = curl_init("https://app.arabybot.com/wa_otp_api/$path");
    curl_setopt_array($curl, [
        CURLOPT_POSTFIELDS     => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'X-Public-Key: ' . ARABYBOT_PUBLIC_KEY,
            'X-Signature: sha256=' . hash_hmac('sha256', $body, ARABYBOT_SECRET),
        ],
    ]);
    $answer = json_decode((string) curl_exec($curl), true);

    return is_array($answer) ? $answer : ['success' => false, 'error_code' => 'no_answer'];
}

// What the visitor is told. Anything about your keys or your balance goes to your error log instead.
function problem(array $answer): string
{
    $known = [
        'missing_phone' => 'phone', 'invalid_phone' => 'phone', 'country_not_served' => 'country',
        'invalid_code' => 'code', 'too_many_attempts' => 'expired', 'expired' => 'expired',
        'already_resolved' => 'expired', 'not_found' => 'expired',
        'cooldown' => 'wait', 'pool_min_gap' => 'wait', 'rate_limit_phone' => 'wait',
    ];
    $code = $answer['error_code'] ?? 'no_answer';
    if (! isset($known[$code])) {
        error_log("ArabyBot: $code");
    }

    return $known[$code] ?? 'down';
}

// People type Arabic digits too: they become 0-9, and spaces and signs go.
function digits(string $text): string
{
    foreach (['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹'] as $ten) {
        $text = str_replace(preg_split('//u', $ten, -1, PREG_SPLIT_NO_EMPTY), range(0, 9), $text);
    }

    return preg_replace('/\D/', '', $text);
}

// "0100 123 4567" and "+20 100 123 4567" are the same number: 201001234567.
function phone_number(string $text): string
{
    $number = digits($text);
    if (strpos($number, '00') === 0) {
        return substr($number, 2);
    }

    return strpos($number, '0') === 0 ? COUNTRY . substr($number, 1) : $number;
}
