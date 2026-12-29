<?php
require dirname(__DIR__) . '/config.php';
require __DIR__ . '/whatsapp-otp.php';

$_SESSION['form'] = $_SESSION['form'] ?? bin2hex(random_bytes(16));

$post = array_filter($_POST, 'is_string');
$problem = '';
if ($post !== []) {
    if (! hash_equals($_SESSION['form'], $post['form'] ?? '')) {
        $problem = 'again';
    } elseif (isset($post['other'])) {
        unset($_SESSION['request']);
    } elseif (isset($post['phone'])) {
        $problem = send_code($db, $post['phone']);
    } elseif (isset($post['code'])) {
        $problem = check_code($db, $post['code']);
    }
}

function send_code(PDO $db, string $typed): string
{
    // Every code costs money: five requests in a quarter of an hour from one address are enough.
    $ip = $_SERVER['REMOTE_ADDR'];
    $db->prepare('DELETE FROM code_requests WHERE asked_at < ?')->execute([time() - 900]);
    $asked = $db->prepare('SELECT COUNT(*) FROM code_requests WHERE ip = ?');
    $asked->execute([$ip]);
    if ($asked->fetchColumn() >= 5) {
        return 'wait';
    }
    $db->prepare('INSERT INTO code_requests VALUES (?, ?)')->execute([$ip, time()]);

    $answer = arabybot('send', ['phone' => phone_number($typed), 'lang' => LANGUAGE]);
    if (empty($answer['success'])) {
        return problem($answer);
    }
    $_SESSION['request'] = $answer['request_id'];

    return '';
}

function check_code(PDO $db, string $typed): string
{
    $answer = arabybot('verify', ['request_id' => $_SESSION['request'] ?? '', 'code' => digits($typed)]);
    if (empty($answer['success'])) {
        $problem = problem($answer);
        if ($problem === 'expired') {
            unset($_SESSION['request']);
        }

        return $problem;
    }

    // The number the code went to, as ArabyBot says it. Never sign in a number that the browser sends here.
    $db->prepare('INSERT IGNORE INTO users (phone) VALUES (?)')->execute([$answer['phone']]);
    $user = $db->prepare('SELECT id FROM users WHERE phone = ?');
    $user->execute([$answer['phone']]);

    session_regenerate_id(true);
    $_SESSION['user_id'] = $user->fetchColumn();
    unset($_SESSION['request']);
    header('Location: account.php');
    exit;
}

$text = [
    'ar' => [
        'title' => 'الدخول برقم الهاتف', 'phone_label' => 'رقم الهاتف', 'send' => 'أرسل الكود على واتساب',
        'code_label' => 'الكود الذي وصلك على واتساب', 'enter' => 'دخول', 'other' => 'رقم آخر',
        'phone' => 'راجع رقم الهاتف.', 'country' => 'لا نرسل أكوادًا إلى هذه الدولة حاليًا.', 'code' => 'الكود غير صحيح.',
        'expired' => 'انتهت صلاحية الكود. اطلب كودًا جديدًا.', 'wait' => 'انتظر قليلًا ثم اطلب الكود مرة أخرى.',
        'again' => 'انتهت صلاحية الصفحة. أعد المحاولة.', 'down' => 'تعذّر إرسال الكود الآن. حاول بعد قليل.',
    ],
    'en' => [
        'title' => 'Sign in with your phone', 'phone_label' => 'Phone number', 'send' => 'Send the code on WhatsApp',
        'code_label' => 'The code you got on WhatsApp', 'enter' => 'Sign in', 'other' => 'Another number',
        'phone' => 'Check the phone number.', 'country' => 'We do not send codes to this country yet.', 'code' => 'That code is not right.',
        'expired' => 'That code has expired. Ask for a new one.', 'wait' => 'Wait a little, then ask for the code again.',
        'again' => 'This page has expired. Try again.', 'down' => 'We cannot send a code right now. Try again soon.',
    ],
][LANGUAGE];
?>
<!doctype html>
<html lang="<?= LANGUAGE ?>" dir="<?= LANGUAGE === 'ar' ? 'rtl' : 'ltr' ?>">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= $text['title'] ?></title>
<style>
  body { font: 17px/1.7 system-ui, sans-serif; max-width: 22rem; margin: 12vh auto; padding: 0 1rem }
  input, button { font: inherit; width: 100%; box-sizing: border-box; padding: .7rem; margin: .4rem 0; border-radius: .6rem; border: 1px solid #98a2b3 }
  input { direction: ltr; text-align: center; letter-spacing: .06em }
  button { background: #0b7a4b; border-color: #0b7a4b; color: #fff; cursor: pointer }
  .plain { background: none; border: 0; color: #344054 }
  .problem { color: #b42318 }
</style>
<h1><?= $text['title'] ?></h1>
<?php if ($problem !== ''): ?><p class="problem" role="alert"><?= $text[$problem] ?></p><?php endif ?>
<form method="post">
  <input type="hidden" name="form" value="<?= $_SESSION['form'] ?>">
  <?php if (empty($_SESSION['request'])): ?>
    <label for="phone"><?= $text['phone_label'] ?></label>
    <input id="phone" name="phone" type="tel" autocomplete="tel" required autofocus>
    <button><?= $text['send'] ?></button>
  <?php else: ?>
    <label for="code"><?= $text['code_label'] ?></label>
    <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required autofocus>
    <button><?= $text['enter'] ?></button>
    <button class="plain" name="other" value="1" formnovalidate><?= $text['other'] ?></button>
  <?php endif ?>
</form>
