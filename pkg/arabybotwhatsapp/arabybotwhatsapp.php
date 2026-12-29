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

require_once __DIR__ . '/src/Api.php';
require_once __DIR__ . '/src/Phone.php';
require_once __DIR__ . '/src/Shop.php';

/**
 * Order messages on WhatsApp through ArabyBot.
 */
class ArabybotWhatsapp extends Module
{
    public function __construct()
    {
        $this->name = 'arabybotwhatsapp';
        $this->tab = 'emailing';
        $this->version = '1.0.0';
        $this->author = 'ArabyBot';
        $this->need_instance = 0;
        $this->ps_versions_compliancy = ['min' => '1.7.8.0', 'max' => '9.99.99'];
        parent::__construct();
        $words = [
            'en' => ['WhatsApp order messages by ArabyBot', 'Confirms each order to the customer on WhatsApp, tells them every new status and the tracking number, and alerts you to new orders.', 'Uninstall it? Its settings and its log are deleted.'],
            'fr' => ['Messages de commande WhatsApp par ArabyBot', 'Confirme chaque commande au client sur WhatsApp, lui annonce chaque nouvel état et le numéro de suivi, et vous prévient des nouvelles commandes.', 'Désinstaller ? Les réglages et le journal du module sont supprimés.'],
            'ar' => ['رسائل الطلبات على واتساب من عربي بوت', 'تؤكد كل طلب للعميل على واتساب، وتبلغه بكل حالة جديدة وبرقم التتبع، وتنبهك بالطلبات الجديدة.', 'هل تريد إزالتها؟ تُحذف إعداداتها وسجلها.'],
        ];
        list($this->displayName, $this->description, $this->confirmUninstall) = $words[$this->language()] ?? $words['en'];
    }

    /**
     * @return bool
     */
    public function install()
    {
        return parent::install() && \ArabyBot\PrestaShop\Shop::install() && $this->registerHook(['actionOrderHistoryAddAfter', 'actionObjectOrderCarrierUpdateAfter']);
    }

    /**
     * @return bool
     */
    public function uninstall()
    {
        return parent::uninstall() && \ArabyBot\PrestaShop\Shop::uninstall();
    }

    /**
     * A new order, or a new status of one. Whatever happens here, the order goes on.
     *
     * @param array{order_history:OrderHistory} $params From PrestaShop
     */
    public function hookActionOrderHistoryAddAfter($params)
    {
        $this->quietly(function () use ($params) {
            $line = $params['order_history'];
            $order = new Order((int) $line->id_order);

            return (new \ArabyBot\PrestaShop\Shop((int) $order->id_shop))->history($line->id_order, $line->id, $line->id_order_state);
        });
    }

    /**
     * The order's carrier was changed: perhaps it has a tracking number now.
     *
     * @param array{object:OrderCarrier} $params From PrestaShop
     */
    public function hookActionObjectOrderCarrierUpdateAfter($params)
    {
        $this->quietly(function () use ($params) {
            $line = $params['object'];
            $order = new Order((int) $line->id_order);

            return (new \ArabyBot\PrestaShop\Shop((int) $order->id_shop))->tracking($line->id_order, $line->tracking_number);
        });
    }

    /**
     * @param callable $do Returns how many messages it put in the queue
     */
    private function quietly($do)
    {
        try {
            if ($do()) {
                \ArabyBot\PrestaShop\Shop::sendLater();
            }
        } catch (\Throwable $e) {
            PrestaShopLogger::addLog('ArabyBot WhatsApp: ' . $e->getMessage(), 3);
        }
    }

    /**
     * The settings page, and the answers to its own requests. PrestaShop lets only those who may configure this module in.
     *
     * @return string
     */
    public function getContent()
    {
        $shop = new \ArabyBot\PrestaShop\Shop();
        $ask = (string) Tools::getValue('abwa');
        if ($ask !== '') {
            $this->answer($shop, $ask);
        }
        $links = ['cron' => $this->cron($shop->setting('CRON'))];
        $here = preg_replace('/([?&])abwa=[^&]*/', '$1', (string) $_SERVER['REQUEST_URI']);
        foreach (['save', 'connect', 'test', 'run', 'log'] as $action) {
            $links[$action] = $here . (strpos($here, '?') === false ? '?' : '&') . 'abwa=' . $action;
        }
        $this->context->smarty->assign([
            'abwa_data' => json_encode($shop->page($this->language(), $links) + ['log' => \ArabyBot\PrestaShop\Shop::log()], JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
            'abwa_path' => $this->_path . 'views/',
            'abwa_version' => $this->version,
        ]);

        return $this->display(__FILE__, 'views/templates/admin/settings.tpl');
    }

    /**
     * @param \ArabyBot\PrestaShop\Shop $shop The settings
     * @param string $ask What the page wants
     */
    private function answer($shop, $ask)
    {
        $sent = (array) json_decode((string) file_get_contents('php://input'), true);
        $answer = ['error' => \ArabyBot\PrestaShop\Shop::text($this->language())['broken'], 'reason' => 'broken'];
        if (!isset($_SERVER['REQUEST_METHOD']) || $_SERVER['REQUEST_METHOD'] !== 'POST') {
            $ask = '';
        }
        if ($ask === 'save') {
            list($settings, $errors) = $shop->check($sent);
            if ($errors) {
                $answer = ['errors' => $errors];
            } else {
                $shop::save($settings);
                $answer = ['saved' => true, 'key' => substr($settings['KEY'], -4), 'cron' => $this->cron($settings['CRON'])];
            }
        } elseif ($ask === 'connect') {
            $answer = $shop->connect($sent);
        } elseif ($ask === 'test') {
            $answer = $shop->test((string) ($sent['kind'] ?? ''), (string) ($sent['to'] ?? ''), (string) ($sent['code'] ?? ''));
        } elseif ($ask === 'run') {
            $shop::run();
            $answer = ['log' => $shop::log()];
        } elseif ($ask === 'log') {
            $answer = ['log' => $shop::log()];
        }
        while (ob_get_level()) {
            ob_end_clean();
        }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($answer, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    /**
     * @param string $secret From the settings
     *
     * @return string The address for a scheduled task
     */
    private function cron($secret)
    {
        return $secret === '' ? '…' : $this->context->link->getModuleLink($this->name, 'cron', ['token' => $secret]);
    }

    /**
     * @return string The two letters of the page's language
     */
    private function language()
    {
        return isset($this->context->language->iso_code) ? (string) $this->context->language->iso_code : 'en';
    }
}
