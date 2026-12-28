<?php

return [
    // Any long random text, the same as in /etc/nut/power-log.conf on the computer. At least 16 characters.
    'secret' => '',

    // The name at the top of the page.
    'name' => 'Office',

    // en, ar or fr
    'language' => 'en',

    // https://www.php.net/timezones
    'timezone' => 'Africa/Cairo',

    // How many days the page draws, 7 to 90.
    'days' => 30,

    // Who may see the page? Empty: everybody who has the address. With a word here, only …/power/?k=that-word opens it.
    'view' => '',
];
