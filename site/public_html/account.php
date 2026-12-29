<?php
// account.php: these lines go at the top of every page that needs a signed-in person.
require dirname(__DIR__) . '/config.php';
if (empty($_SESSION['user_id'])) {
    header('Location: login.php');
    exit;
}

$user = $db->prepare('SELECT phone FROM users WHERE id = ?');
$user->execute([$_SESSION['user_id']]);
echo '+', $user->fetchColumn();
