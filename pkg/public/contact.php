<?php
// The address your form sends to: <form method="post" action="/contact.php">
$home = __DIR__ . '/../contact-form'; // where the contact-form folder is, best outside the public folder

require $home . '/lib.php';

(static function (string $home): void {
    $words = [
        'en' => ['dir' => 'ltr', 'thanks' => 'Thank you, your message has arrived.', 'back' => 'Back to the site', 'wrong' => 'Please check these fields and send again:',
                 'many' => 'You have sent several messages already. Please try again in an hour.', 'fault' => 'Your message could not be saved. Please try again later.',
                 'name' => 'name', 'email' => 'e-mail address', 'phone' => 'phone number', 'message' => 'message'],
        'ar' => ['dir' => 'rtl', 'thanks' => 'شكرًا لك، وصلت رسالتك.', 'back' => 'العودة إلى الموقع', 'wrong' => 'راجع هذه الخانات ثم أرسل مرة أخرى:',
                 'many' => 'أرسلت عدة رسائل بالفعل. حاول مرة أخرى بعد ساعة.', 'fault' => 'لم نتمكن من حفظ رسالتك. حاول مرة أخرى بعد قليل.',
                 'name' => 'الاسم', 'email' => 'البريد الإلكتروني', 'phone' => 'رقم الهاتف', 'message' => 'الرسالة'],
    ];
    $e = static function (string $s): string {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    };
    $json = strpos((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), 'application/json') !== false;
    $lang = 'en';
    $site = '/';
    $say = static function (int $status, string $text, array $fields = []) use (&$lang, &$site, $words, $e, $json): void {
        http_response_code($status);
        header('Cache-Control: no-store');
        header('X-Robots-Tag: noindex');
        if ($json) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['ok' => $status === 200, 'message' => $text, 'fields' => $fields], JSON_UNESCAPED_UNICODE);
            return;
        }
        $w = $words[$lang];
        header('Content-Type: text/html; charset=utf-8');
        $list = '';
        foreach ($fields as $f) {
            $list .= '<li>' . $e($w[$f] ?? $f) . '</li>';
        }
        echo '<!DOCTYPE html><html lang="' . $lang . '" dir="' . $w['dir'] . '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'
            . $e($text) . '</title><body style="font:18px/1.7 system-ui,sans-serif;max-width:32em;margin:12vh auto;padding:0 1.2em"><p>' . $e($text) . '</p>'
            . ($list ? "<ul>$list</ul>" : '') . '<p><a href="' . $e($site) . '">' . $e($w['back']) . '</a></p>';
    };

    try {
        $app = new ArabyBot\ContactForm\App($home);
        $lang = $app->config->get('language') === 'ar' ? 'ar' : 'en';
        $site = $app->config->get('form_url');
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            header('Allow: POST');
            header('Location: ' . $site, true, 303);
            return;
        }
        if (!$app->store->room('from ' . hash('sha256', $app->visitorIp($_SERVER)), (int) $app->config->get('per_visitor_per_hour'), 3600, false)) {
            $say(429, $words[$lang]['many']);
            return;
        }
        [$message, $wrong] = $app->receive($_POST, $_SERVER);
        if ($message === null) {
            $say(422, $words[$lang]['wrong'], $wrong);
            return;
        }
        $app->store->room('from ' . hash('sha256', $app->visitorIp($_SERVER)), PHP_INT_MAX, 3600);
    } catch (Throwable $t) {
        error_log('contact-form: ' . $t->getMessage());
        $say(500, $words[$lang]['fault']);
        return;
    }

    // The visitor gets the same answer whatever Akismet says, and does not wait for it.
    ignore_user_abort(true);
    if (!$json && $app->config->get('thanks_url') !== '') {
        header('Location: ' . $app->config->get('thanks_url'), true, 303);
    } else {
        $say(200, $words[$lang]['thanks']);
    }
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } elseif (function_exists('litespeed_finish_request')) {
        litespeed_finish_request();
    }
    try {
        $app->process($message['id']);
        if (random_int(1, 10) === 1) {
            $app->chores();
        }
    } catch (Throwable $t) {
        error_log('contact-form: ' . $t->getMessage());
    }
})($home);
