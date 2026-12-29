<?php
/**
 * ArabyBot WhatsApp for PrestaShop. Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
 * It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 *
 * @author    ArabyBot <support@arabybot.com>
 * @copyright 2026 ArabyBot
 * @license   https://www.gnu.org/licenses/gpl-3.0.html GPL-3.0-or-later
 */
return [
    'dir' => 'ltr',
    'title' => 'ArabyBot WhatsApp', 'connection' => 'Connection', 'messages' => 'Messages', 'log' => 'Log',
    'start' => 'In ArabyBot open Developer tools, make a send key and paste it here.', 'guide' => 'Step by step', 'enabled' => 'Send messages',
    'key' => 'Send key', 'keySaved' => 'Saved, it ends with', 'keyHelp' => 'Leave the box empty to keep the saved key.', 'check' => 'Check the connection',
    'from' => 'Send from', 'fromFirst' => 'The first number of the account', 'connected' => 'Connected. Your number:', 'problem' => 'ArabyBot answered:',
    'phoneOptional' => 'The phone number is optional in your store\'s address form, and a customer without one gets no message. To ask for it, open Customers > Addresses, press "Set required fields for this section" and tick "phone".',
    'messagesHelp' => 'Every message is off until you switch it on. Make its template in ArabyBot first: copy the ready text under the message, and a template with that name is chosen by itself.',
    'kinds' => [
        'order' => ['Order received', 'To the customer, as soon as the order is placed'],
        'status' => ['New status', 'To the customer, when the order\'s status changes: processing, shipped, delivered…'],
        'tracking' => ['Tracking number', 'To the customer, when the order gets a tracking number'],
        'owner' => ['New order, to you', 'To the store\'s own WhatsApp numbers'],
    ],
    'template' => 'Template', 'none' => 'No template', 'pending' => 'waits for Meta', 'places' => 'What goes in each place', 'readyTitle' => 'Ready text', 'readyHelp' => 'In ArabyBot make a template with this name and the category Utility, then paste the text:', 'copy' => 'Copy', 'copied' => 'Copied',
    'samplesHelp' => 'Samples for Meta:', 'notify' => 'Only for the statuses that PrestaShop itself sends an email for', 'only' => 'Or choose the statuses yourself', 'onlyHelp' => 'Once one is ticked, only the ticked ones count.', 'onlyFor' => 'Which statuses count',
    'owners' => 'Your numbers', 'ownersHelp' => 'With the country code, up to five, with commas between them.',
    'test' => 'Send a test', 'testTo' => 'Your number with the country code', 'testHelp' => 'A real WhatsApp message with sample values, at Meta\'s usual price. Save first.', 'testMissing' => 'Save a template for this message first, and write a number with its country code.', 'send' => 'Send', 'sent' => 'Sent on WhatsApp', 'notSent' => 'Not sent:',
    'save' => 'Save', 'saved' => 'Saved.', 'savedOff' => 'Saved. "Send messages" is off, so nothing leaves yet.', 'badKey' => 'A send key starts with abk_', 'needsTemplate' => 'Choose a template before you switch this message on.', 'needsSame' => 'The templates of the languages must have the same number of places.', 'needsOwner' => 'Write your number first.', 'broken' => 'The store did not answer. Reload the page and try again.',
    'logEmpty' => 'No messages yet.', 'order' => 'Order', 'message' => 'Message', 'state' => 'State', 'time' => 'Time', 'refresh' => 'Refresh', 'run' => 'Send what waits now',
    'cron' => 'Messages leave with the order. If ArabyBot or WhatsApp does not answer at that moment, the next order takes the waiting ones along. To be sure on a quiet day, let your hosting open this address every ten minutes:',
    'states' => ['sent' => 'Sent', 'waiting' => 'Waiting', 'sending' => 'Being sent', 'failed' => 'Not sent', 'skipped' => 'Skipped', 'unknown' => 'Not certain'],
    'reasons' => ['NO_PHONE' => 'No valid phone number in the order', 'NO_ORDER' => 'The order is gone', 'NO_TEMPLATE' => 'No template for it'],
    'fields' => ['customer' => 'Customer', 'number' => 'Order number', 'store' => 'Store', 'total' => 'Total', 'payment' => 'Payment method', 'products' => 'Products', 'status' => 'Status', 'carrier' => 'Carrier', 'tracking' => 'Tracking number', 'link' => 'Tracking page', 'city' => 'City', 'phone' => 'Customer\'s phone'],
    'samples' => ['customer' => 'Sara Ali', 'number' => 'XKBKNABJK', 'store' => 'Your store', 'total' => '$120.00', 'payment' => 'Cash on delivery', 'products' => 'Linen shirt × 2, Belt', 'status' => 'Shipped', 'carrier' => 'Fast Delivery', 'tracking' => '7781234', 'link' => 'https://example.com/track/7781234', 'city' => 'Cairo', 'phone' => '+20 100 123 4567'],
    'ready' => [
        'order' => ['prestashop_order', 'Hello {{1}}, we have received your order number {{2}} from {{3}}. The total is {{4}} and the payment is: {{5}}. We will write to you here when anything changes.'],
        'status' => ['prestashop_status', 'Hello {{1}}, your order number {{2}} from {{3}} has a new status: {{4}}. Reply to this message if you have a question.'],
        'tracking' => ['prestashop_tracking', 'Hello {{1}}, your order number {{2}} from {{3}} is on its way with {{4}}. The tracking number is {{5}}. Reply to this message if you have a question.'],
        'owner' => ['prestashop_new_order', 'New order number {{1}} in {{2}}. The total is {{3}} and the payment is: {{4}}. The products: {{5}}. Open your store\'s admin to prepare it.'],
    ],
];
