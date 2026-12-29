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

namespace ArabyBot\PrestaShop;

if (!defined('_PS_VERSION_') && !defined('ABWA_TEST')) {
    exit;
}

/**
 * The shop: its settings, its orders and the queue of messages. A checkout is never slowed down or broken by WhatsApp: the
 * order writes a line in the queue, and the message leaves after the page has been answered.
 */
class Shop
{
    const VERSION = '1.0.0';
    /** The settings' names in PrestaShop start with this. */
    const CODE = 'ABWA_';
    const TABLE = 'arabybotwhatsapp';
    /** After this many hours a message is too old to be useful. */
    const HOURS = 36;
    const ATTEMPTS = 12;
    /** A tracking number on an order older than this is an old order being tidied up, not news. */
    const DAYS = 60;
    /** What can be written in a template's places */
    const FIELDS = ['customer', 'number', 'store', 'total', 'payment', 'products', 'status', 'carrier', 'tracking', 'link', 'city', 'phone'];
    /** The four messages, and what goes in their places when the ready texts are used */
    const MESSAGES = [
        'order' => ['customer', 'number', 'store', 'total', 'payment'],
        'status' => ['customer', 'number', 'store', 'status'],
        'tracking' => ['customer', 'number', 'store', 'carrier', 'tracking'],
        'owner' => ['number', 'store', 'total', 'payment', 'products'],
    ];
    /** The settings, all of them */
    const SETTINGS = ['STATUS', 'KEY', 'FROM', 'OWNERS', 'NOTIFY', 'STATUSES', 'MESSAGES', 'SHOP', 'CRON'];

    /** @var int The shop of a multistore, 0 for the one of this page */
    private $shop;
    /** @var bool The end of this request sends the queue */
    private static $waiting = false;

    /**
     * @param int $shop PrestaShop's id of the shop
     */
    public function __construct($shop = 0)
    {
        $this->shop = (int) $shop;
    }

    /**
     * @param string $name One of SETTINGS
     * @param mixed $default When it is not set
     *
     * @return mixed
     */
    public function setting($name, $default = '')
    {
        $value = $this->shop ? \Configuration::get(self::CODE . $name, null, (int) \Shop::getGroupFromShop($this->shop), $this->shop) : \Configuration::get(self::CODE . $name);
        if ($value === null || $value === false || $value === '') {
            return $default;
        }

        return in_array($name, ['STATUSES', 'MESSAGES'], true) ? (array) json_decode((string) $value, true) : $value;
    }

    /**
     * @return Api
     */
    public function api()
    {
        return new Api($this->setting('KEY'), $this->setting('FROM'));
    }

    /**
     * What the settings say about one message.
     *
     * @param string $kind One of MESSAGES
     *
     * @return array{on:bool,templates:array<string,array{name:string,language:string,names:array<int,string>|null}>,fields:array<int,string>}
     */
    public function rule($kind)
    {
        $all = $this->setting('MESSAGES', []);

        return (array) ($all[$kind] ?? []) + ['on' => false, 'templates' => [], 'fields' => self::MESSAGES[$kind]];
    }

    /**
     * @return string With PrestaShop's prefix
     */
    private static function table()
    {
        return '`' . _DB_PREFIX_ . self::TABLE . '`';
    }

    /**
     * The table of messages.
     *
     * @return bool
     */
    public static function install()
    {
        return \Db::getInstance()->execute('CREATE TABLE IF NOT EXISTS ' . self::table() . ' (
            `id_message` INT(11) UNSIGNED NOT NULL AUTO_INCREMENT,
            `reference` VARCHAR(80) NOT NULL,
            `kind` VARCHAR(12) NOT NULL,
            `id_order` INT(11) UNSIGNED NOT NULL,
            `id_order_state` INT(11) UNSIGNED NOT NULL DEFAULT 0,
            `id_shop` INT(11) UNSIGNED NOT NULL DEFAULT 0,
            `recipient` VARCHAR(20) NOT NULL DEFAULT \'\',
            `status` VARCHAR(10) NOT NULL DEFAULT \'waiting\',
            `attempts` INT(3) UNSIGNED NOT NULL DEFAULT 0,
            `reason` VARCHAR(255) NOT NULL DEFAULT \'\',
            `next_at` DATETIME NOT NULL,
            `date_add` DATETIME NOT NULL,
            `date_upd` DATETIME NOT NULL,
            PRIMARY KEY (`id_message`),
            UNIQUE KEY `reference` (`reference`),
            KEY `status` (`status`, `next_at`)
        ) ENGINE=' . _MYSQL_ENGINE_ . ' DEFAULT CHARSET=utf8mb4');
    }

    /**
     * @return bool
     */
    public static function uninstall()
    {
        foreach (self::SETTINGS as $name) {
            \Configuration::deleteByName(self::CODE . $name);
        }

        return \Db::getInstance()->execute('DROP TABLE IF EXISTS ' . self::table());
    }

    /**
     * An order got a line in its history: which messages does that mean?
     *
     * @param int $id_order The order
     * @param int $id_history The new line
     * @param int $id_state Its status
     *
     * @return int How many were put in the queue
     */
    public function history($id_order, $id_history, $id_state)
    {
        $id_order = (int) $id_order;
        $id_history = (int) $id_history;
        $id_state = (int) $id_state;
        if (!$id_order || !$id_history || !$this->setting('STATUS', 0) || $this->setting('KEY') === '') {
            return 0;
        }
        $before = (int) \Db::getInstance()->getValue('SELECT `id_order_state` FROM `' . _DB_PREFIX_ . 'order_history` WHERE `id_order` = ' . $id_order . ' AND `id_order_history` < ' . $id_history . ' ORDER BY `id_order_history` DESC', false);
        $added = 0;
        if (!$before) { // The first status of an order: it has just been placed.
            if ($this->rule('order')['on']) {
                $added += $this->add('order', $id_order, $id_state, $id_order . '-' . $id_history);
            }
            if ($this->rule('owner')['on']) {
                foreach ($this->owners() as $n => $number) {
                    $added += $this->add('owner', $id_order, $id_state, $id_order . '-' . $id_history . ($n ? '-' . $n : ''), $number);
                }
            }

            return $added;
        }
        if ($before === $id_state || !$this->rule('status')['on'] || !$this->counts($id_state)) {
            return 0;
        }

        return $this->add('status', $id_order, $id_state, $id_order . '-' . $id_history);
    }

    /**
     * Is the customer told about this status?
     *
     * @param int $id_state PrestaShop's id
     *
     * @return bool
     */
    private function counts($id_state)
    {
        $only = array_map('intval', $this->setting('STATUSES', []));
        if ($only) {
            return in_array((int) $id_state, $only, true);
        }

        return !$this->setting('NOTIFY', 1) || (bool) \Db::getInstance()->getValue('SELECT `send_email` FROM `' . _DB_PREFIX_ . 'order_state` WHERE `id_order_state` = ' . (int) $id_state);
    }

    /**
     * An order has a tracking number now.
     *
     * @param int $id_order The order
     * @param string $number The tracking number
     *
     * @return int How many were put in the queue
     */
    public function tracking($id_order, $number)
    {
        $number = trim((string) $number);
        if ($number === '' || !$this->setting('STATUS', 0) || $this->setting('KEY') === '' || !$this->rule('tracking')['on']) {
            return 0;
        }
        $fresh = \Db::getInstance()->getValue('SELECT `id_order` FROM `' . _DB_PREFIX_ . 'orders` WHERE `id_order` = ' . (int) $id_order . ' AND `date_add` > DATE_SUB(NOW(), INTERVAL ' . self::DAYS . ' DAY)');

        // The number is part of the reference: a corrected one is told again, the same one never.
        return $fresh ? $this->add('tracking', $id_order, 0, (int) $id_order . '-' . substr(md5($number), 0, 10)) : 0;
    }

    /**
     * The numbers that hear about new orders.
     *
     * @return array<int,string>
     */
    public function owners()
    {
        preg_match_all('/\d{8,15}/', (string) $this->setting('OWNERS'), $m);

        return array_slice(array_values(array_unique($m[0])), 0, 5);
    }

    /**
     * Each message has one reference, here and at ArabyBot: it can never go twice.
     *
     * @param string $kind One of MESSAGES
     * @param int $id_order The order
     * @param int $id_state The status it speaks about
     * @param string $reference What makes it the only one of its kind
     * @param string $recipient Only for the shop's own numbers
     *
     * @return int 1 when it is new
     */
    private function add($kind, $id_order, $id_state, $reference, $recipient = '')
    {
        $db = \Db::getInstance();
        $db->execute('INSERT IGNORE INTO ' . self::table() . ' SET `reference` = \'' . pSQL($kind . '-' . $reference) . '\', `kind` = \'' . pSQL($kind) . '\', `id_order` = ' . (int) $id_order . ', `id_order_state` = ' . (int) $id_state . ', `id_shop` = ' . (int) $this->shop . ', `recipient` = \'' . pSQL($recipient) . '\', `next_at` = NOW(), `date_add` = NOW(), `date_upd` = NOW()');

        return $db->Affected_Rows() > 0 ? 1 : 0;
    }

    /** Send after the page has gone to the customer. */
    public static function sendLater()
    {
        if (self::$waiting) {
            return;
        }
        self::$waiting = true;
        register_shutdown_function(function () {
            $free = true;
            if (function_exists('fastcgi_finish_request')) {
                fastcgi_finish_request();
            } elseif (function_exists('litespeed_finish_request')) {
                litespeed_finish_request();
            } else {
                $free = false; // The customer still waits for the page.
            }
            try {
                self::run(10, $free ? 120 : 5);
            } catch (\Throwable $e) {
                \PrestaShopLogger::addLog('ArabyBot WhatsApp: ' . $e->getMessage(), 3);
            }
        });
    }

    /**
     * Send what waits, for every shop of the installation.
     *
     * @param int $limit At most this many
     * @param int $seconds After this long the rest waits for the next time
     *
     * @return int How many left
     */
    public static function run($limit = 50, $seconds = 60)
    {
        $start = microtime(true);
        $db = \Db::getInstance();
        // A request that died in the middle: the same reference is safe to send again.
        $db->execute('UPDATE ' . self::table() . ' SET `status` = \'waiting\' WHERE `status` = \'sending\' AND `date_upd` < DATE_SUB(NOW(), INTERVAL 10 MINUTE)');
        $db->execute('UPDATE ' . self::table() . ' SET `status` = \'failed\', `reason` = LEFT(CONCAT(\'TOO_OLD \', `reason`), 250), `date_upd` = NOW() WHERE `status` = \'waiting\' AND `date_add` < DATE_SUB(NOW(), INTERVAL ' . self::HOURS . ' HOUR)');
        $sent = 0;
        $closed = []; // Shops whose messages cannot leave now
        foreach ((array) $db->executeS('SELECT * FROM ' . self::table() . ' WHERE `status` = \'waiting\' AND `next_at` <= NOW() ORDER BY `id_message` LIMIT ' . (int) $limit, true, false) as $message) {
            if (microtime(true) - $start > $seconds) {
                break;
            }
            if (isset($closed[$message['id_shop']])) {
                continue;
            }
            $db->execute('UPDATE ' . self::table() . ' SET `status` = \'sending\', `attempts` = `attempts` + 1, `date_upd` = NOW() WHERE `id_message` = ' . (int) $message['id_message'] . ' AND `status` = \'waiting\'');
            if ($db->Affected_Rows() < 1) {
                continue; // Another request took it.
            }
            list($status, $reason, $wait) = (new self($message['id_shop']))->deliver($message);
            if ($status === 'waiting' && $message['attempts'] + 1 >= self::ATTEMPTS) {
                $status = 'failed';
            }
            $db->execute('UPDATE ' . self::table() . ' SET `status` = \'' . pSQL($status) . '\', `reason` = \'' . pSQL(mb_substr($reason, 0, 250)) . '\', `next_at` = DATE_ADD(NOW(), INTERVAL ' . (int) $wait . ' MINUTE), `date_upd` = NOW() WHERE `id_message` = ' . (int) $message['id_message']);
            if ($status === 'sent') {
                ++$sent;
            } elseif ($wait) {
                $closed[$message['id_shop']] = true; // Nothing would leave now: the rest of this shop waits too.
            }
        }

        return $sent;
    }

    /**
     * @param array<string,mixed> $message A line of the queue
     *
     * @return array{0:string,1:string,2:int} Its new status, why, and the minutes until the next try
     */
    private function deliver($message)
    {
        $order = $this->order($message['id_order'], $message['id_order_state']);
        if (!$order) {
            return ['skipped', 'NO_ORDER', 0];
        }
        $owner = $message['kind'] === 'owner';
        $to = $owner ? $message['recipient'] : $order['to'];
        if ($to === '') {
            return ['skipped', 'NO_PHONE', 0];
        }
        $rule = $this->rule($message['kind']);
        $template = $this->template($rule, $owner ? '' : $order['language']);
        if (!$template) {
            return ['failed', 'NO_TEMPLATE', 0];
        }
        try {
            $this->api()->send($to, $template['name'], $template['language'], self::fill($rule['fields'], $template['names'] ?? null, $order), $this->setting('SHOP', 'prestashop') . '-' . $message['reference']);

            return ['sent', '', 0];
        } catch (ApiError $e) {
            $minutes = $e->kind === ApiError::ACCOUNT ? 60 : min(60, 5 * ($message['attempts'] + 1));
            $status = [ApiError::LATER => 'waiting', ApiError::ACCOUNT => 'waiting', ApiError::UNCERTAIN => 'unknown', ApiError::REFUSED => 'failed'];

            return [$status[$e->kind], $e->getMessage(), $status[$e->kind] === 'waiting' ? $minutes : 0];
        }
    }

    /**
     * The template in the language of the order, else in the shop's own, else the first there is.
     *
     * @param array<string,mixed> $rule The message's settings
     * @param string $code PrestaShop's language code
     *
     * @return array{name:string,language:string,names:array<int,string>|null}|null
     */
    public function template($rule, $code)
    {
        foreach ([$code, self::own()] as $want) {
            if ($want !== '' && !empty($rule['templates'][$want]['name'])) {
                return $rule['templates'][$want];
            }
        }
        foreach ($rule['templates'] as $template) {
            if (!empty($template['name'])) {
                return $template;
            }
        }

        return null;
    }

    /**
     * @return string The code of the shop's own language
     */
    private static function own()
    {
        return (string) \Language::getIsoById((int) \Configuration::get('PS_LANG_DEFAULT'));
    }

    /**
     * @param array<int,string> $fields What goes in each place
     * @param array<int,string>|null $names The places' names, for a template that has names in place of numbers
     * @param array<string,string> $order From order()
     *
     * @return array<int|string,string>
     */
    public static function fill($fields, $names, $order)
    {
        $values = [];
        foreach (array_values($fields) as $i => $field) {
            $value = (string) ($order[$field] ?? '');
            $values[$names[$i] ?? $i] = $value === '' ? '-' : $value; // Meta refuses an empty value.
        }

        return $values;
    }

    /**
     * What the messages say about an order.
     *
     * @param int $id_order The order
     * @param int $id_state The status the message speaks about, 0 for the order's own
     *
     * @return array<string,string>
     */
    public function order($id_order, $id_state)
    {
        $order = new \Order((int) $id_order);
        if (!\Validate::isLoadedObject($order)) {
            return [];
        }
        $lang = (int) $order->id_lang;
        $customer = new \Customer((int) $order->id_customer);
        $state = new \OrderState((int) ($id_state ?: $order->current_state), $lang);
        $shop = new \Shop((int) $order->id_shop);
        $to = $phone = $city = '';
        foreach (array_unique([(int) $order->id_address_delivery, (int) $order->id_address_invoice]) as $id) {
            $address = new \Address($id);
            if (!\Validate::isLoadedObject($address)) {
                continue;
            }
            $city = $city !== '' ? $city : (string) $address->city;
            $country = \Country::getIsoById((int) $address->id_country) ?: \Country::getIsoById((int) \Configuration::get('PS_COUNTRY_DEFAULT'));
            foreach ([$address->phone_mobile, $address->phone] as $number) {
                if ($to === '') {
                    $to = Phone::of($number, (string) $country);
                    $phone = $to !== '' ? (string) $number : $phone;
                }
            }
        }
        $products = [];
        foreach ((array) $order->getProductsDetail() as $p) {
            $products[] = self::plain($p['product_name'], 60) . ($p['product_quantity'] > 1 ? ' × ' . (int) $p['product_quantity'] : '');
        }
        $more = count($products) - 5;
        $shipping = (array) \Db::getInstance()->getRow('SELECT `id_carrier`, `tracking_number` FROM `' . _DB_PREFIX_ . 'order_carrier` WHERE `id_order` = ' . (int) $id_order . ' ORDER BY `id_order_carrier` DESC', false);
        $carrier = new \Carrier((int) ($shipping['id_carrier'] ?? $order->id_carrier), $lang);
        $tracking = trim((string) ($shipping['tracking_number'] ?? ''));

        return [
            'customer' => self::plain($customer->firstname . ' ' . $customer->lastname, 80),
            'number' => self::plain($order->reference, 20),
            'store' => self::plain($shop->name, 80),
            'total' => self::price((float) $order->total_paid, (int) $order->id_currency),
            'payment' => self::plain($order->payment, 120),
            'products' => self::plain(implode(', ', array_slice($products, 0, 5)) . ($more > 0 ? ' +' . $more : ''), 300),
            'status' => self::plain(is_array($state->name) ? reset($state->name) : $state->name),
            // PrestaShop calls the shop's own carrier "0" in some versions and gives it the shop's name in others.
            'carrier' => self::plain($carrier->name === '0' || !$carrier->name ? $shop->name : $carrier->name, 80),
            'tracking' => self::plain($tracking, 80),
            'link' => $tracking !== '' && $carrier->url ? self::plain(str_replace('@', rawurlencode($tracking), $carrier->url), 500) : '',
            'city' => self::plain($city, 80),
            'phone' => self::plain($phone, 30),
            'to' => $to,
            'language' => (string) \Language::getIsoById($lang),
        ];
    }

    /**
     * @param float $amount The total
     * @param int $id_currency PrestaShop's id
     *
     * @return string
     */
    private static function price($amount, $id_currency)
    {
        $iso = (string) (new \Currency($id_currency))->iso_code;
        try {
            return self::plain(\Context::getContext()->getCurrentLocale()->formatPrice($amount, $iso));
        } catch (\Throwable $e) { // No language in this request.
            return number_format($amount, 2) . ' ' . $iso;
        }
    }

    /**
     * One line of plain text: WhatsApp refuses line breaks inside a value.
     *
     * @param string|null $text Perhaps with HTML
     * @param int $long Letters
     *
     * @return string
     */
    public static function plain($text, $long = 200)
    {
        $text = html_entity_decode((string) $text, ENT_QUOTES, 'UTF-8');
        $text = strip_tags((string) preg_replace('/<(br|\/p|\/li|\/div)\b[^>]*>/i', ' ', $text));
        $text = trim((string) preg_replace('/[\s\x{00A0}\x{202F}]+/u', ' ', $text));

        return mb_strlen($text) > $long ? mb_substr($text, 0, $long - 1) . '…' : $text;
    }

    /**
     * Everything the settings page needs, without the key.
     *
     * @param string $language The admin's language
     * @param array<string,string> $links Where the page asks
     *
     * @return array<string,mixed>
     */
    public function page($language, $links)
    {
        $lang = (int) \Context::getContext()->language->id;
        $languages = $statuses = $messages = [];
        foreach (\Language::getLanguages(true) as $row) {
            $languages[] = ['code' => $row['iso_code'], 'name' => self::plain(preg_replace('/\s*\(.*\)$/u', '', $row['name']))];
        }
        foreach (\OrderState::getOrderStates($lang) as $row) {
            if (empty($row['deleted'])) {
                $statuses[] = ['id' => (int) $row['id_order_state'], 'name' => self::plain($row['name']), 'mail' => !empty($row['send_email'])];
            }
        }
        foreach (array_keys(self::MESSAGES) as $kind) {
            $rule = $this->rule($kind);
            foreach ($rule['templates'] as $code => $t) {
                $rule['templates'][$code] = $t['name'] . '|' . $t['language'];
            }
            $rule['templates'] = (object) $rule['templates'];
            $messages[$kind] = $rule;
        }
        $key = (string) $this->setting('KEY');
        $ready = $samples = [];
        foreach (['ar', 'en', 'fr'] as $two) {
            $ready[$two] = self::text($two)['ready'];
            $samples[$two] = self::text($two)['samples'];
        }

        return [
            'text' => self::text($language), 'links' => $links, 'fields' => self::FIELDS, 'defaults' => self::MESSAGES, 'ready' => $ready, 'samples' => $samples,
            'languages' => $languages, 'statuses' => $statuses, 'phoneOptional' => !\Db::getInstance()->getValue('SELECT COUNT(*) FROM `' . _DB_PREFIX_ . 'required_field` WHERE `field_name` IN (\'phone\', \'phone_mobile\')'),
            'status' => (int) $this->setting('STATUS', 0), 'key' => $key === '' ? '' : substr($key, -4), 'from' => (string) $this->setting('FROM'), 'owners' => (string) $this->setting('OWNERS'),
            'notify' => (int) $this->setting('NOTIFY', 1), 'only' => array_map('intval', $this->setting('STATUSES', [])), 'messages' => $messages,
        ];
    }

    /**
     * The page's words.
     *
     * @param string $language Two letters
     *
     * @return array<string,mixed>
     */
    public static function text($language)
    {
        $two = strtolower(substr((string) $language, 0, 2));

        return require __DIR__ . '/../texts/' . (in_array($two, ['ar', 'fr'], true) ? $two : 'en') . '.php';
    }

    /**
     * Ask ArabyBot for the account's numbers and templates.
     *
     * @param array<string,mixed> $data From the page: a key that is not saved yet, perhaps
     *
     * @return array<string,mixed>
     */
    public function connect($data)
    {
        $key = trim((string) ($data['key'] ?? ''));
        $api = new Api($key !== '' ? $key : $this->setting('KEY'), $data['from'] ?? $this->setting('FROM'));
        try {
            $numbers = [];
            foreach ((array) ($api->me()['numbers'] ?? []) as $n) {
                $numbers[] = ['number' => (string) ($n['number'] ?? ''), 'name' => (string) ($n['name'] ?? '')];
            }

            return ['numbers' => $numbers, 'templates' => (object) $api->templates()];
        } catch (ApiError $e) {
            return ['error' => $e->getMessage(), 'reason' => $e->reason];
        }
    }

    /**
     * Check what the page sends and make the settings of it.
     *
     * @param array<string,mixed> $data From the page
     *
     * @return array{0:array<string,mixed>,1:array<string,string>} The settings, and the errors: field => name of the text
     */
    public function check($data)
    {
        $errors = [];
        $key = trim((string) ($data['key'] ?? ''));
        if ($key !== '' && !preg_match('/^abk_\S{8,200}$/', $key)) {
            $errors['key'] = 'badKey';
        }
        $key = $key !== '' ? $key : (string) $this->setting('KEY');
        $from = (string) preg_replace('/\D+/', '', (string) ($data['from'] ?? ''));
        $known = null;
        if ($key !== '' && !$errors) {
            try {
                $known = (new Api($key, $from))->templates();
            } catch (ApiError $e) {
                $known = null; // ArabyBot does not answer now: what was chosen before is kept.
            }
        }
        $messages = [];
        foreach (self::MESSAGES as $kind => $fields) {
            $given = (array) ($data['messages'][$kind] ?? []);
            $before = $this->rule($kind)['templates'];
            $templates = $counts = [];
            foreach ((array) ($given['templates'] ?? []) as $code => $chosen) {
                if (!preg_match('/^[A-Za-z_-]{2,12}$/', (string) $code) || !is_string($chosen) || strpos($chosen, '|') === false) {
                    continue;
                }
                if ($known !== null && isset($known[$chosen])) {
                    $templates[$code] = ['name' => $known[$chosen]['name'], 'language' => $known[$chosen]['language'], 'names' => $known[$chosen]['names']];
                    $counts[$known[$chosen]['count']] = true;
                } elseif (isset($before[$code]) && $before[$code]['name'] . '|' . $before[$code]['language'] === $chosen) {
                    $templates[$code] = $before[$code];
                }
            }
            $on = !empty($given['on']);
            if ($on && !$templates) {
                $errors[$kind] = 'needsTemplate';
            } elseif (count($counts) > 1) {
                $errors[$kind] = 'needsSame';
            }
            $chosen = array_values(array_intersect((array) ($given['fields'] ?? []), self::FIELDS));
            $messages[$kind] = ['on' => $on, 'templates' => $templates, 'fields' => array_slice($counts ? array_pad($chosen, (int) key($counts), 'number') : ($chosen ?: $fields), 0, $counts ? (int) key($counts) : 20)];
        }
        preg_match_all('/\d{8,15}/', (string) preg_replace('/(?<=\d)[ ().-]+(?=\d)/', '', (string) ($data['owners'] ?? '')), $owners);
        if ($messages['owner']['on'] && !$owners[0]) {
            $errors['owners'] = 'needsOwner';
        }

        return [[
            'STATUS' => empty($data['status']) ? 0 : 1, 'KEY' => $key, 'FROM' => $from, 'OWNERS' => implode(', ', array_slice(array_unique($owners[0]), 0, 5)), 'NOTIFY' => empty($data['notify']) ? 0 : 1,
            'STATUSES' => json_encode(array_values(array_filter(array_map('intval', (array) ($data['only'] ?? []))))), 'MESSAGES' => json_encode($messages, JSON_UNESCAPED_UNICODE),
            'SHOP' => $this->setting('SHOP') ?: bin2hex(random_bytes(4)), 'CRON' => $this->setting('CRON') ?: bin2hex(random_bytes(16)),
        ], $errors];
    }

    /**
     * @param array<string,mixed> $settings From check()
     */
    public static function save($settings)
    {
        foreach ($settings as $name => $value) {
            \Configuration::updateValue(self::CODE . $name, $value);
        }
    }

    /**
     * One real message with sample values.
     *
     * @param string $kind One of MESSAGES
     * @param string $to With the country code
     * @param string $code PrestaShop's language code
     *
     * @return array<string,mixed>
     */
    public function test($kind, $to, $code)
    {
        $to = (string) preg_replace('/\D+/', '', (string) $to);
        $rule = isset(self::MESSAGES[$kind]) ? $this->rule($kind) : ['templates' => []];
        if (empty($rule['templates'][$code]['name']) || strlen($to) < 8 || strlen($to) > 15) {
            return ['error' => '', 'reason' => 'testMissing'];
        }
        $template = $rule['templates'][$code];
        $samples = self::text($template['language'])['samples'];
        $samples['store'] = self::plain(\Configuration::get('PS_SHOP_NAME'), 80);
        try {
            $this->api()->send($to, $template['name'], $template['language'], self::fill($rule['fields'], $template['names'] ?? null, $samples), 'test-' . bin2hex(random_bytes(8)));

            return ['sent' => true];
        } catch (ApiError $e) {
            return ['error' => $e->getMessage(), 'reason' => $e->reason];
        }
    }

    /**
     * The last messages, newest first. No phone number and no text is kept.
     *
     * @return array<int,array<string,mixed>>
     */
    public static function log()
    {
        $rows = [];
        $link = \Context::getContext()->link;
        foreach ((array) \Db::getInstance()->executeS('SELECT m.*, o.`reference` AS `number` FROM ' . self::table() . ' m LEFT JOIN `' . _DB_PREFIX_ . 'orders` o ON (o.`id_order` = m.`id_order`) ORDER BY m.`id_message` DESC LIMIT 50', true, false) as $row) {
            $rows[] = [
                'order' => $row['number'] ?: (string) $row['id_order'], 'link' => $link->getAdminLink('AdminOrders', true, ['route' => 'admin_orders_view', 'orderId' => (int) $row['id_order']]),
                'kind' => $row['kind'], 'status' => $row['status'], 'reason' => $row['reason'], 'at' => substr($row['date_upd'], 0, 16),
            ];
        }

        return $rows;
    }
}
