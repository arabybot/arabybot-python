<?php

// Copy this file to a folder outside the web folder, fill it in, and name it in DOMAIN_WATCH_CONFIG.
return [
    'url' => 'https://domain-watch.example.com',       // where this app answers
    'client_id' => '',                                  // from the Shopify Dev Dashboard
    'client_secret' => '',                              // from the Shopify Dev Dashboard; keep the file readable only by you (chmod 600)
    'link_key' => '',                                   // any long random text; it signs the links in messages
    'handle' => 'your-app-handle',                      // the app's name in admin.shopify.com/store/…/apps/<handle>
    'from' => 'alerts@example.com',                     // a mailbox that receives answers
    'database' => __DIR__.'/domain-watch.sqlite',
    'links' => [
        'help' => ['en' => 'https://example.com/help'],
        'privacy' => 'https://example.com/privacy',
    ],
];
