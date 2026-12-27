<?php
/**
 * whatsapp-link-guard for PHP 7.4 and later, one file. MIT. https://arabybot.com/guides/whatsapp-link-captcha
 * The number leaves the server only after Turnstile, hCaptcha or Cap has accepted the visitor.
 *
 *   require 'whatsapp-link-guard.php';
 *   whatsapp_link_guard(['service' => 'turnstile', 'secret' => getenv('TURNSTILE_SECRET'), 'phone' => '201001234567', 'text' => 'Hello']);
 */
function whatsapp_link_guard_link(array $contact): array
{
    $phone = strtr((string) ($contact['phone'] ?? ''), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
    $digits = preg_replace('/^00/', '', preg_replace('/\D/', '', $phone));
    if (strlen($digits) < 8 || strlen($digits) > 15 || $digits[0] === '0') {
        throw new InvalidArgumentException('phone must be the full international number, for example 201001234567');
    }
    $text = (string) ($contact['text'] ?? '');

    return ['number' => '+' . $digits, 'url' => 'https://wa.me/' . $digits . ($text === '' ? '' : '?text=' . rawurlencode($text))];
}

/** Decides without sending anything: [status, body as an array]. $ask is the call to the service, replaceable in tests. */
function whatsapp_link_guard_decide(array $options, string $method, array $fields, ?callable $ask = null): array
{
    $services = [
        'turnstile' => ['https://challenges.cloudflare.com/turnstile/v0/siteverify', 'cf-turnstile-response'],
        'hcaptcha'  => ['https://api.hcaptcha.com/siteverify', 'h-captcha-response'],
        'cap'       => [rtrim((string) ($options['endpoint'] ?? ''), '/') . '/siteverify', 'cap-token'], // your own server
    ];
    $service = $options['service'] ?? 'turnstile';
    if (! isset($services[$service])) { throw new InvalidArgumentException('service must be turnstile, hcaptcha or cap'); }
    if (empty($options['secret'])) { throw new InvalidArgumentException('secret is missing'); }
    if ($service === 'cap' && ! preg_match('#^https?://[^/]+/.+#', (string) ($options['endpoint'] ?? ''))) { throw new InvalidArgumentException('endpoint must be the address of your Cap server with the site key, for example https://cap.example.com/0123456789/'); }
    if ($service === 'cap' && ! empty($options['hostnames'])) { throw new InvalidArgumentException('Cap does not report host names: limit the site key to your site on the Cap server instead'); }
    [$url, $field] = $services[$service];
    $contacts = $options['contacts'] ?? ['default' => ['phone' => $options['phone'] ?? '', 'text' => $options['text'] ?? '']];

    if ($method !== 'POST') { return [405, ['error' => 'method']]; }
    $token = $fields['token'] ?? $fields[$field] ?? null;
    if (! is_string($token) || $token === '' || strlen($token) > 8192) { return [400, ['error' => 'missing-token']]; }
    $name = $fields['contact'] ?? array_key_first($contacts);
    if (! is_string($name) && ! is_int($name) || ! isset($contacts[$name])) { return [400, ['error' => 'unknown-contact']]; }

    $result = ($ask ?? 'whatsapp_link_guard_ask')($url, ['secret' => $options['secret'], 'response' => $token], (int) ($options['timeout'] ?? 8), $service === 'cap');
    if (! is_array($result)) { return [502, ['error' => 'service-unreachable']]; }
    if (($result['success'] ?? false) !== true) { return [403, ['error' => 'refused']]; }
    if (! empty($options['hostnames']) && ! in_array($result['hostname'] ?? '', $options['hostnames'], true)) { return [403, ['error' => 'other-site']]; }

    return [200, whatsapp_link_guard_link($contacts[$name])];
}

function whatsapp_link_guard_ask(string $url, array $fields, int $timeout, bool $json = false): ?array
{
    $body = $json ? json_encode($fields) : http_build_query($fields);
    $type = 'Content-Type: application/' . ($json ? 'json' : 'x-www-form-urlencoded');
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => [$type], CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout]);
        $reply = curl_exec($c);
    } else {
        $reply = @file_get_contents($url, false, stream_context_create(['http' => ['method' => 'POST', 'header' => $type, 'content' => $body, 'timeout' => $timeout, 'ignore_errors' => true]]));
    }
    $result = is_string($reply) ? json_decode($reply, true) : null;

    return is_array($result) ? $result : null;
}

function whatsapp_link_guard(array $options): void
{
    $json   = strpos($_SERVER['CONTENT_TYPE'] ?? '', 'json') !== false;
    $fields = $json ? json_decode((string) file_get_contents('php://input'), true) : $_POST;
    [$status, $body] = whatsapp_link_guard_decide($options, $_SERVER['REQUEST_METHOD'] ?? 'GET', is_array($fields) ? $fields : []);
    header('Cache-Control: no-store');
    if ($status === 405) { header('Allow: POST'); }
    if (strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_SLASHES);
    } elseif ($status === 200) {
        header('Referrer-Policy: no-referrer');
        header('Location: ' . $body['url'], true, 303);
    } else {
        http_response_code($status);
        header('Content-Type: text/plain; charset=utf-8');
        echo $body['error'], "\n";
    }
}
