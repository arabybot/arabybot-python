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

if (!defined('_PS_VERSION_')) {
    exit;
}

/**
 * The address for a scheduled task: sends what waits.
 */
class ArabybotWhatsappCronModuleFrontController extends ModuleFrontController
{
    /** @var bool */
    public $ssl = true;

    public function postProcess()
    {
        $secret = (string) (new \ArabyBot\PrestaShop\Shop())->setting('CRON');
        header('Content-Type: text/plain; charset=utf-8');
        header('X-Robots-Tag: noindex');
        if ($secret === '' || !hash_equals($secret, (string) Tools::getValue('token'))) {
            header('HTTP/1.1 403 Forbidden');
            exit('No');
        }
        exit('Sent: ' . \ArabyBot\PrestaShop\Shop::run());
    }
}
