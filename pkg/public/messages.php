<?php
// Your page: what arrived, what was held as spam, and the two buttons that teach Akismet. You may give this file another name.
$home = __DIR__ . '/../contact-form'; // the same folder as in contact.php

require $home . '/lib.php';

(static function (string $home): void {
    $all = [
        'en' => ['title' => 'Messages from the website', 'inbox' => 'Inbox', 'held' => 'Held as spam', 'settings' => 'Akismet key', 'out' => 'Sign out', 'password' => 'Password',
            'in' => 'Sign in', 'bad' => 'That is not the password.', 'many' => 'Too many tries. Wait a quarter of an hour.', 'nopass' => 'Set password_hash in config.php first: php cli.php password',
            'spam' => 'This is spam', 'ham' => 'Not spam', 'delete' => 'Delete', 'empty' => 'Nothing here.', 'old' => 'This page was open for too long. Please try again.',
            'v' => ['clean' => 'Akismet: not spam', 'spam' => 'Akismet: spam', 'blatant' => 'Akismet: certainly spam', 'none' => 'not checked', 'waiting' => 'being checked'],
            'r' => ['spam' => 'you reported it as spam', 'ham' => 'you reported it as a real message'], 'sent' => 'sent to', 'again' => 'Akismet will be asked again',
            'done' => 'Done.', 'untold' => 'Moved, but Akismet could not be reached. Press the button again later to report it.', 'gone' => 'This message is no longer here.',
            'key' => 'Your key', 'set' => 'A key is saved. It ends with', 'notset' => 'No key is saved, so only the hidden field stops robots.', 'save' => 'Check and save', 'saved' => 'The key is good and saved.', 'removed' => 'The key was removed.',
            'where' => 'You find it on akismet.com/account. An empty field removes the saved key.', 'newer' => 'Newer', 'older' => 'Older'],
        'ar' => ['title' => 'رسائل الموقع', 'inbox' => 'الوارد', 'held' => 'محجوزة كسبام', 'settings' => 'مفتاح Akismet', 'out' => 'خروج', 'password' => 'كلمة المرور',
            'in' => 'دخول', 'bad' => 'كلمة المرور غير صحيحة.', 'many' => 'محاولات كثيرة. انتظر ربع ساعة.', 'nopass' => 'ضع password_hash في config.php أولًا بالأمر: php cli.php password',
            'spam' => 'هذه سبام', 'ham' => 'ليست سبام', 'delete' => 'حذف', 'empty' => 'لا شيء هنا.', 'old' => 'بقيت الصفحة مفتوحة وقتًا طويلًا. حاول مرة أخرى.',
            'v' => ['clean' => 'رأي Akismet: ليست سبام', 'spam' => 'رأي Akismet: سبام', 'blatant' => 'رأي Akismet: سبام مؤكد', 'none' => 'لم تُفحص', 'waiting' => 'قيد الفحص'],
            'r' => ['spam' => 'أبلغت أنها سبام', 'ham' => 'أبلغت أنها رسالة حقيقية'], 'sent' => 'أُرسلت إلى', 'again' => 'سيُسأل Akismet مرة أخرى',
            'done' => 'تم.', 'untold' => 'نُقلت الرسالة، لكن تعذر الوصول إلى Akismet. اضغط الزر لاحقًا لتبليغه.', 'gone' => 'لم تعد هذه الرسالة هنا.',
            'key' => 'مفتاحك', 'set' => 'يوجد مفتاح محفوظ، وآخره', 'notset' => 'لا يوجد مفتاح محفوظ، فلا يوقف الروبوتات إلا الخانة المخفية.', 'save' => 'افحص واحفظ', 'saved' => 'المفتاح سليم وتم حفظه.', 'removed' => 'أُزيل المفتاح.',
            'where' => 'تجده في صفحة حسابك على akismet.com/account. وإرسال الخانة فارغة يزيل المفتاح المحفوظ.', 'newer' => 'الأحدث', 'older' => 'الأقدم'],
    ];
    $e = static function ($s): string {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    };
    $nonce = base64_encode(random_bytes(12));
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$nonce'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

    try {
        $app = new ArabyBot\ContactForm\App($home);
    } catch (Throwable $t) {
        http_response_code(500);
        error_log('contact-form: ' . $t->getMessage());
        echo 'The settings are not complete. The reason is in the error log of the site.';
        return;
    }
    $lang = $app->config->get('language') === 'ar' ? 'ar' : 'en';
    $w = $all[$lang];
    $self = strtok((string) ($_SERVER['REQUEST_URI'] ?? ''), '?') ?: 'messages.php';

    session_name('contact_form');
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => strpos($app->config->get('site'), 'https:') === 0, 'path' => $self]);
    session_start();
    $_SESSION['token'] = $_SESSION['token'] ?? bin2hex(random_bytes(16));
    $hash = (string) $app->config->get('password_hash');
    $in = $hash !== '' && hash_equals(hash('sha256', $hash), (string) ($_SESSION['in'] ?? '')); // a new password signs everybody out
    $note = '';
    $show = in_array($_GET['show'] ?? '', ['held', 'settings'], true) ? $_GET['show'] : 'inbox';

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $do = is_string($_POST['do'] ?? null) ? $_POST['do'] : '';
        $id = is_string($_POST['id'] ?? null) ? $_POST['id'] : '';
        if (!hash_equals($_SESSION['token'], is_string($_POST['token'] ?? null) ? $_POST['token'] : '')) {
            $note = $w['old'];
        } elseif (!$in && $do === 'in' && $hash !== '') {
            $who = 'login ' . hash('sha256', $app->visitorIp($_SERVER));
            if (!$app->store->room($who, 5, 900)) {
                $note = $w['many'];
            } elseif (password_verify(is_string($_POST['password'] ?? null) ? $_POST['password'] : '', $hash)) {
                session_regenerate_id(true);
                $_SESSION['in'] = hash('sha256', $hash);
                header('Location: ' . $self, true, 303);
                return;
            } else {
                $note = $w['bad'];
            }
        } elseif ($in) {
            try {
                if ($do === 'out') {
                    $_SESSION = [];
                    session_destroy();
                    header('Location: ' . $self, true, 303);
                    return;
                }
                if ($do === 'spam' || $do === 'ham') {
                    $note = ['ok' => $w['done'], 'not told' => $w['untold'], 'gone' => $w['gone']][$app->mark($id, $do === 'spam')];
                } elseif ($do === 'delete') {
                    $app->store->delete($id);
                    $note = $w['done'];
                } elseif ($do === 'key') {
                    $key = is_string($_POST['key'] ?? null) ? $_POST['key'] : '';
                    $note = $app->saveKey($key) ?? (trim($key) === '' ? $w['removed'] : $w['saved']);
                }
            } catch (InvalidArgumentException $t) {
                $note = $w['gone'];
            }
        }
    }

    $token = '<input type="hidden" name="token" value="' . $e($_SESSION['token']) . '">';
    echo '<!DOCTYPE html><html lang="' . $lang . '" dir="' . ($lang === 'ar' ? 'rtl' : 'ltr') . '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>', $e($w['title']), '</title><style nonce="', $nonce, '">
*{box-sizing:border-box}body{font:16px/1.65 system-ui,"Segoe UI",Tahoma,sans-serif;color:#1c2430;background:#f3f4f6;margin:0}main{max-width:760px;margin:0 auto;padding:20px 16px 60px}
h1{font-size:22px;margin:0 0 14px}nav{display:flex;flex-wrap:wrap;gap:4px 18px;align-items:center;border-bottom:1px solid #cfd5dd;margin-bottom:16px}
nav a{padding:8px 0;color:#1c2430;text-decoration:none;border-bottom:3px solid transparent}nav a.on{border-color:#176b4d;font-weight:600}nav form{margin-inline-start:auto}
.note{background:#fff7dd;border:1px solid #d9b84a;border-radius:6px;padding:9px 13px;margin:0 0 16px}article{background:#fff;border:1px solid #d8dde4;border-radius:8px;padding:14px 16px;margin-bottom:12px}
article header{display:flex;flex-wrap:wrap;gap:2px 12px;justify-content:space-between}time,small{color:#566070;font-size:14px}dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 14px;margin:8px 0 10px}
dt{color:#566070}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:plaintext}.do{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}form{margin:0}
button{font:inherit;padding:6px 14px;border-radius:6px;border:1px solid #9aa4b2;background:#fff;color:#1c2430;cursor:pointer}button.main{background:#176b4d;border-color:#176b4d;color:#fff}
input[type=password],input[type=text]{font:inherit;width:100%;max-width:320px;padding:8px 10px;border:1px solid #8b95a4;border-radius:6px;display:block;margin:6px 0 12px}
:focus-visible{outline:3px solid #2f6fdb;outline-offset:2px}@media(max-width:480px){dl{grid-template-columns:1fr}dt{margin-top:4px}}</style><main><h1>', $e($w['title']), '</h1>';

    if (!$in) {
        echo $note !== '' ? '<p class="note" role="status">' . $e($note) . '</p>' : '';
        echo $hash === '' ? '<p>' . $e($w['nopass']) . '</p>'
            : '<form method="post">' . $token . '<label>' . $e($w['password']) . '<input type="password" name="password" autocomplete="current-password" required autofocus></label><button class="main" name="do" value="in">' . $e($w['in']) . '</button></form>';
        echo '</main>';
        return;
    }

    $app->chores();
    $messages = $app->store->all();
    $held = array_values(array_filter($messages, static function (array $m): bool {
        return $m['state'] === 'held';
    }));
    $inbox = array_values(array_filter($messages, static function (array $m): bool {
        return $m['state'] !== 'held';
    }));
    echo '<nav>';
    foreach (['inbox' => count($inbox), 'held' => count($held), 'settings' => null] as $k => $n) {
        echo '<a href="?show=', $k, '"', $show === $k ? ' class="on" aria-current="page"' : '', '>', $e($w[$k]), $n === null ? '' : " ($n)", '</a>';
    }
    echo '<form method="post">', $token, '<button name="do" value="out">', $e($w['out']), '</button></form></nav>';
    echo $note !== '' ? '<p class="note" role="status">' . $e($note) . '</p>' : '';

    if ($show === 'settings') {
        $key = $app->key();
        echo '<p>', $key === '' ? $e($w['notset']) : $e($w['set']) . ' <bdi dir="ltr">' . $e(substr($key, -3)) . '</bdi>.', '</p><form method="post">', $token,
            '<label>', $e($w['key']), '<input type="text" name="key" dir="ltr" autocomplete="off" spellcheck="false"></label><button class="main" name="do" value="key">', $e($w['save']), '</button></form><p><small>', $e($w['where']), '</small></p></main>';
        return;
    }

    $list = $show === 'held' ? $held : $inbox;
    $page = max(1, (int) ($_GET['page'] ?? 1));
    echo $list ? '' : '<p>' . $e($w['empty']) . '</p>';
    foreach (array_slice($list, ($page - 1) * 30, 30) as $m) {
        $state = [$w['v'][$m['verdict']] ?? $m['verdict']];
        if ($m['verdict'] === 'none' && $m['help'] !== '') {
            $state[] = $m['help'];
        }
        if ($m['again_at'] > 0) {
            $state[] = $w['again'];
        }
        if ($m['reported'] !== '') {
            $state[] = $w['r'][$m['reported']];
        }
        if ($m['sent'] !== '') {
            $state[] = $w['sent'] . ': ' . $m['sent'];
        }
        echo '<article><header><strong><bdi>', $e($m['fields']['name'] ?? '…'), '</bdi></strong><time datetime="', gmdate('c', $m['at']), '" dir="ltr">', date('Y-m-d H:i', $m['at']), '</time></header><dl>';
        foreach ($m['fields'] as $k => $v) {
            if ($k !== 'name') {
                echo '<dt>', $e($k), '</dt><dd>', $e($v), '</dd>';
            }
        }
        echo '</dl><small>', implode(' · ', array_map($e, $state)), '</small><form method="post" class="do" action="?show=', $show, '">', $token, '<input type="hidden" name="id" value="', $e($m['id']), '">';
        if ($m['reported'] !== 'spam') {
            echo '<button name="do" value="spam"', '>', $e($w['spam']), '</button>';
        }
        if ($m['state'] === 'held') {
            echo '<button class="main" name="do" value="ham">', $e($w['ham']), '</button>';
        }
        echo '<button name="do" value="delete">', $e($w['delete']), '</button></form></article>';
    }
    if (count($list) > 30) {
        echo '<p>', $page > 1 ? '<a href="?show=' . $show . '&amp;page=' . ($page - 1) . '">' . $e($w['newer']) . '</a> ' : '', count($list) > $page * 30 ? '<a href="?show=' . $show . '&amp;page=' . ($page + 1) . '">' . $e($w['older']) . '</a>' : '', '</p>';
    }
    echo '</main>';
})($home);
