<?php

return [

    // The country of numbers typed without a calling code, such as EG or SA.
    'country' => env('ARABYBOT_COUNTRY', 'EG'),

    // The countries you send codes to, such as ['EG', 'SA']. Empty: every country the package reads.
    // A short list is the best protection against people who make a site send codes abroad at your cost.
    'countries' => [],

    // The column of your users' table that holds the number, as +201001234567.
    'column' => 'phone',

    // Whether a number without an account gets one. When false, the page says that there is no such account.
    'register' => true,

    // Where a person goes after the login, unless they were on their way to another page.
    'home' => '/',

    'remember' => true,

    // Codes cost money, so each of these is a limit on sending: [codes, minutes].
    'limits' => [
        'phone' => [3, 10],
        'visitor' => [10, 60],
    ],

    // Tries of a code by one visitor, on top of the tries that ArabyBot allows for each code.
    'tries' => [20, 10],

];
