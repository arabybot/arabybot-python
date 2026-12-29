<?php
// config.php: one folder ABOVE public_html, where no browser can open it.

const ARABYBOT_PUBLIC_KEY = 'ab_otp_...';
const ARABYBOT_SECRET = 'sk_otp_...';
const COUNTRY = '20';  // added to numbers typed without a country code: 20 Egypt, 966 Saudi Arabia
const LANGUAGE = 'ar'; // of the WhatsApp message and of the page: ar or en

$db = new PDO('mysql:host=localhost;dbname=my_site;charset=utf8mb4', 'my_user', 'my_password');
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

session_start([
    'cookie_httponly' => true,
    'cookie_samesite' => 'Lax',
    'cookie_secure'   => ! empty($_SERVER['HTTPS']),
    'use_strict_mode' => true,
]);
