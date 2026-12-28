<?php
// Copy this file to config.php and fill it in. Lines you do not need can stay as they are.
return [
    // The site and the page that holds the form.
    'site'     => 'https://example.com',
    'form_url' => 'https://example.com/contact.html',
    'language' => 'en',                 // language of the form and of the messages page: en or ar

    // Where the visitor lands after sending. Empty = a short thank-you page.
    'thanks_url' => '',

    // Fields of your form besides name, email and message.
    'text_fields'   => ['phone'],       // typed by the visitor: Akismet sees them
    'choice_fields' => ['subject'],     // picked from a list: you see them, Akismet does not
    'required'      => ['name', 'message'],
    'honeypot'      => 'company_fax',   // the hidden field that only robots fill in

    // WhatsApp, through ArabyBot. Leave the key empty to do without it.
    'whatsapp_key'      => '',          // a send key, begins with abk_
    'whatsapp_to'       => ['+201001234567'],
    'whatsapp_template' => 'new_form',
    'whatsapp_language' => 'en',
    'whatsapp_per_hour' => 30,          // more than this wait on the messages page

    // A copy by mail. Both addresses, or none.
    'mail_to'   => '',
    'mail_from' => '',                  // an address of your own domain

    // Password of the messages page: run  php cli.php password  and paste the line here.
    'password_hash' => '',

    // How long messages are kept, in days.
    'keep_days'      => 180,
    'keep_spam_days' => 30,

    // Only behind a proxy such as Cloudflare: the header that carries the visitor's address.
    // Leave it empty if visitors can also reach the server directly, because then anybody can write this header.
    'client_ip_header' => '',           // CF-Connecting-IP
];
