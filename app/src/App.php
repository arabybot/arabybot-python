<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** The pages and answers of the app. */
final class App
{
    /** Looks a shop may ask for in a day. The daily watch is not counted. */
    private const LOOKS = 150;

    private const LETTERS = 6;

    public function __construct(
        private array $config,
        private Store $store,
        private Shopify $shopify,
        private Checks $checks,
        private Links $links,
        private Letters $letters,
    ) {}

    /**
     * @param  array<string, string>  $query
     * @param  array<string, string>  $headers  names in lower case
     * @return array{0: int, 1: array<string, string>, 2: string}
     */
    public function answer(string $method, string $path, array $query, array $headers, string $body): array
    {
        return match (true) {
            $path === '/webhooks' => $this->webhook($method, $headers, $body),
            str_starts_with($path, '/api/') => $this->api($method, substr($path, 5), $headers, $body),
            $path === '/confirm', $path === '/stop' => $this->letterLink(substr($path, 1), $method, $query),
            in_array($path, ['/', '/domain', '/settings'], true) && in_array($method, ['GET', 'HEAD'], true) => $this->page($query, $headers),
            default => [404, ['Content-Type' => 'text/plain; charset=utf-8'], 'Not found'],
        };
    }

    private function webhook(string $method, array $headers, string $body): array
    {
        if ($method !== 'POST') {
            return [405, ['Allow' => 'POST'], ''];
        }
        if (! $this->shopify->isFromShopify($body, $headers['x-shopify-hmac-sha256'] ?? '')) {
            return [401, [], ''];
        }
        $shop = json_decode($body, true)['shop_domain'] ?? $headers['x-shopify-shop-domain'] ?? '';
        // Customers' data is never here, so the two messages about a customer have nothing to find or remove.
        if (in_array($headers['x-shopify-topic'] ?? '', ['shop/redact', 'app/uninstalled'], true) && is_string($shop) && Shopify::isShop($shop)) {
            $this->store->forget($shop);
        }

        return [200, [], ''];
    }

    private function api(string $method, string $what, array $headers, string $body): array
    {
        $token = preg_match('/^Bearer (\S+)$/', $headers['authorization'] ?? '', $m) ? $m[1] : '';
        $shop = $this->shopify->shopOf($token);
        if ($shop === null) {
            return self::json(['error' => 'session'], 401, ['X-Shopify-Retry-Invalid-Session-Request' => '1']);
        }
        if ($method !== 'POST') {
            return self::json(['error' => 'failed'], 405);
        }
        $in = json_decode($body, true);
        $in = is_array($in) ? $in : [];
        if ($what !== 'open' && $this->store->shop($shop) === null) {
            $this->store->open($shop, 'en', '');
        }

        return match ($what) {
            'open' => $this->open($shop, $in, $token),
            'look' => $this->look($shop, $in),
            'add' => $this->add($shop, $in),
            'drop' => $this->drop($shop, $in),
            'date' => $this->date($shop, $in),
            'settings' => $this->settings($shop, $in, $token),
            'again' => $this->again($shop),
            default => self::json(['error' => 'failed'], 404),
        };
    }

    private function open(string $shop, array $in, string $token): array
    {
        $this->store->open($shop, substr(self::text($in, 'locale') ?: 'en', 0, 12), self::text($in, 'name'));
        if (is_array($in['hosts'] ?? null)) {
            $names = [];
            foreach (array_slice($in['hosts'], 0, Store::MOST_DOMAINS) as $host) {
                $name = is_string($host) ? Name::clean($host) : null;
                if ($name !== null && ! str_ends_with($name, '.myshopify.com')) {
                    $names[] = $name;
                }
            }
            $this->store->follow($shop, $names);
        }
        $row = $this->store->shop($shop);

        return self::json($this->state($shop) + ['suggest' => $row['email'] === '' ? ($this->shopify->emailOf($shop, $token) ?? '') : '']);
    }

    // An answer the person can act on (a wrong name, a full list) is an ordinary answer, 200, with the word for it in "error".
    private function look(string $shop, array $in): array
    {
        $row = $this->own($shop, $in);
        if ($row === null) {
            return self::json(['error' => 'failed'], 404);
        }
        if ($row['result'] === null || time() - $row['checked'] > 3600 || (($in['again'] ?? false) === true && time() - $row['checked'] > 20)) {
            if (! $this->store->within($shop, self::LOOKS)) {
                return $row['result'] === null ? self::json(['error' => 'often']) : self::json(['domain' => $this->domain($shop, $row)]);
            }
            $this->store->result($shop, $row['name'], $this->checks->look($row['name'], (bool) $row['in_store'], $row['own_date']));
        }

        return self::json(['domain' => $this->domain($shop, $this->store->domain($shop, $row['name']))]);
    }

    private function add(string $shop, array $in): array
    {
        $name = Name::clean(self::text($in, 'name'));
        if ($name === null || str_ends_with($name, '.myshopify.com')) {
            return self::json(['error' => 'bad_name']);
        }
        // The store's own name may be the one with "www.", and its report covers both.
        foreach ($this->store->domains($shop) as $row) {
            if (Name::bare($row['name']) === Name::bare($name)) {
                return self::json($this->state($shop) + ['name' => $row['name']]);
            }
        }
        $name = Name::bare($name);
        if (! $this->store->add($shop, $name)) {
            return self::json(['error' => 'full']);
        }

        return self::json($this->state($shop) + ['name' => $name]);
    }

    private function drop(string $shop, array $in): array
    {
        $this->store->drop($shop, self::text($in, 'name'));

        return self::json($this->state($shop));
    }

    private function date(string $shop, array $in): array
    {
        $row = $this->own($shop, $in);
        $date = self::text($in, 'date');
        $time = preg_match('/^\d{4}-\d\d-\d\d$/', $date) ? strtotime($date.' UTC') : false;
        if ($row === null || ($date !== '' && ($time === false || gmdate('Y-m-d', $time) !== $date || $time < time() - 366 * 86400 || $time > time() + 101 * 366 * 86400))) {
            return self::json(['error' => 'bad_date']);
        }
        $this->store->ownDate($shop, $row['name'], $date === '' ? null : $date);
        $this->store->result($shop, $row['name'], $this->checks->look($row['name'], (bool) $row['in_store'], $date === '' ? null : $date));

        return self::json(['domain' => $this->domain($shop, $this->store->domain($shop, $row['name']))]);
    }

    private function settings(string $shop, array $in, string $token): array
    {
        $language = self::text($in, 'language');
        $this->store->language($shop, in_array($language, Words::LANGUAGES, true) ? $language : '');
        $email = self::text($in, 'email');
        $on = ($in['alerts'] ?? false) === true;
        $before = $this->store->shop($shop);
        if (($on || $email !== '') && (strlen($email) > 190 || filter_var($email, FILTER_VALIDATE_EMAIL) === false)) {
            return self::json(['error' => 'bad_email']);
        }
        // The address Shopify itself has confirmed for the person at the screen needs no second proof. Any other one does.
        $proven = strcasecmp($email, $before['email']) === 0 && $before['confirmed'] === 1;
        if ($on && ! $proven) {
            $own = $this->shopify->emailOf($shop, $token);
            $proven = $own !== null && strcasecmp($own, $email) === 0;
        }
        $this->store->alerts($shop, $email, $proven, $on);
        $now = $this->store->shop($shop);
        $said = 'saved';
        if ($on && ($before['alerts'] !== 1 || strcasecmp($email, $before['email']) !== 0)) {
            if (! $this->store->within('letters:'.$shop, self::LETTERS)) {
                return self::json(['error' => 'often'] + $this->state($shop));
            }
            $proven ? $this->letters->started($now, $this->words($now), $this->store->domains($shop)) : $this->letters->confirm($now, $this->words($now));
            $said = $proven ? 'alerts_started' : 'confirm_sent';
        }

        return self::json(['said' => $said] + $this->state($shop));
    }

    private function again(string $shop): array
    {
        $row = $this->store->shop($shop);
        if ($row['alerts'] !== 1 || $row['confirmed'] === 1) {
            return self::json($this->state($shop));
        }
        if (! $this->store->within('letters:'.$shop, self::LETTERS)) {
            return self::json(['error' => 'often']);
        }
        $this->letters->confirm($row, $this->words($row));

        return self::json(['said' => 'confirm_sent'] + $this->state($shop));
    }

    /** What the page shows: the domains, the alerts and the sentences of the chosen language. */
    private function state(string $shop): array
    {
        $row = $this->store->shop($shop);
        $words = $this->words($row);

        return [
            'language' => $words->language, 'chosen' => $row['language'], 'rtl' => $words->rtl(), 'ui' => $words->all['ui'], 'most' => Store::MOST_DOMAINS,
            'alerts' => ['on' => $row['alerts'] === 1, 'email' => $row['email'], 'confirmed' => $row['confirmed'] === 1],
            'sample' => $words->say('news', 'ends', ['name' => 'example.com', 'date' => gmdate('Y-m-d', time() + 14 * 86400), 'days' => 14]),
            'domains' => array_map(fn (array $domain): array => $this->domain($shop, $domain), $this->store->domains($shop)),
        ];
    }

    private function domain(string $shop, array $row): array
    {
        $words = $this->words($this->store->shop($shop));
        $out = ['name' => $row['name'], 'shown' => Name::show($row['name']), 'inStore' => (bool) $row['in_store'], 'ownDate' => $row['own_date'], 'checked' => $row['checked'], 'result' => null];
        $result = $row['result'];
        if ($result === null) {
            return $out;
        }
        $groups = [];
        foreach ($result['groups'] as $group => $findings) {
            $level = 'ok';
            $list = [];
            foreach ($findings as $finding) {
                [$title, $text] = $words->finding($finding);
                $level = Checks::LEVELS[$finding['level']] > Checks::LEVELS[$level] ? $finding['level'] : $level;
                $list[] = ['code' => $finding['code'], 'level' => $finding['level'], 'title' => $title, 'text' => $text, 'records' => $finding['records'] ?? []];
            }
            $groups[] = ['key' => $group, 'level' => $level === 'info' ? 'ok' : $level, 'findings' => $list];
        }
        $days = $result['ends'] === null ? null : Checks::days($result['ends']);
        $out['result'] = [
            'level' => $result['level'] === 'info' ? 'ok' : $result['level'], 'ends' => $result['ends'] === null ? null : $words->date($result['ends']), 'days' => $days, 'own' => $result['own'],
            'left' => $days === null || $days < 0 || $days > 60 ? null : $words->say('ui', 'days_left', ['days' => $days]),
            'registrar' => $result['registrar'] === '' ? null : $words->say('ui', 'registrar', ['registrar' => $result['registrar']]), 'groups' => $groups,
        ];

        return $out;
    }

    private function own(string $shop, array $in): ?array
    {
        return $this->store->domain($shop, self::text($in, 'name'));
    }

    private function words(array $row): Words
    {
        return Words::for($row['language'] ?: $row['locale']);
    }

    /** The page itself holds nothing about any shop. Everything comes after Shopify has said who is asking. */
    private function page(array $query, array $headers): array
    {
        $shop = Shopify::isShop($query['shop'] ?? '') ? $query['shop'] : ($this->shopify->shopOf($query['id_token'] ?? '') ?? '');
        $row = $shop === '' ? null : $this->store->shop($shop);
        $words = Words::for(($row['language'] ?? '') ?: ($query['locale'] ?? '') ?: ($headers['accept-language'] ?? 'en'));
        $stamp = substr(hash('sha256', filemtime(__DIR__.'/../public/app.js').filemtime(__DIR__.'/../public/app.css')), 0, 10);
        $start = json_encode(['language' => $words->language, 'rtl' => $words->rtl(), 'ui' => $words->all['ui'], 'links' => $this->config['links']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
        $title = htmlspecialchars($words->all['ui']['title'], ENT_QUOTES);
        $html = '<!doctype html><html lang="'.$words->language.'" dir="'.($words->rtl() ? 'rtl' : 'ltr').'"><head><meta charset="utf-8">'
            .'<meta name="shopify-api-key" content="'.htmlspecialchars($this->config['client_id'], ENT_QUOTES).'">'
            .'<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script><script src="https://cdn.shopify.com/shopifycloud/polaris-2.js"></script>'
            .'<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>'.$title.'</title>'
            .'<link rel="stylesheet" href="/app.css?v='.$stamp.'"><script type="application/json" id="start">'.$start.'</script><script src="/app.js?v='.$stamp.'" defer></script></head>'
            .'<body><s-app-nav id="nav"><s-link href="/" rel="home">'.$title.'</s-link><s-link href="/settings">'.htmlspecialchars($words->all['ui']['settings'], ENT_QUOTES).'</s-link></s-app-nav><div id="app"></div></body></html>';

        return [200, [
            'Content-Type' => 'text/html; charset=utf-8', 'Cache-Control' => 'no-store', 'Referrer-Policy' => 'strict-origin-when-cross-origin', 'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => 'frame-ancestors '.($shop === '' ? '' : 'https://'.$shop.' ').'https://admin.shopify.com; object-src \'none\'; base-uri \'none\'',
        ], $html];
    }

    /** A person follows a link from a message. Mail scanners open links too, so only the button on the page does anything. */
    private function letterLink(string $what, string $method, array $query): array
    {
        $read = $this->links->read($what, $query['t'] ?? '');
        $row = $read === null ? null : $this->store->shop($read[0]);
        if ($row === null || strcasecmp($row['email'], $read[1]) !== 0) {
            $words = Words::for('en');

            return $this->small($words, $words->say('letter', 'link_old'), $words->say('letter', 'link_old_text'), null);
        }
        $words = $this->words($row);
        $v = ['shop' => Letters::called($row)];
        if ($method === 'POST') {
            if ($what === 'stop') {
                $this->store->alerts($row['shop'], $row['email'], $row['confirmed'] === 1, false);

                return $this->small($words, $words->say('letter', 'stopped'), $words->say('letter', 'stopped_text'), null);
            }
            if ($row['confirmed'] !== 1) {
                $this->store->alerts($row['shop'], $row['email'], true, true);
                $this->letters->started($this->store->shop($row['shop']), $words, $this->store->domains($row['shop']));
            }

            return $this->small($words, $words->say('letter', 'confirmed'), $words->say('letter', 'confirmed_text'), null);
        }

        return $what === 'stop'
            ? $this->small($words, $words->say('letter', 'stop_ask', $v), '', $words->say('letter', 'stop_button'))
            : $this->small($words, $words->say('letter', 'confirm_subject', $v), $words->say('letter', 'alerts_page', $v), $words->say('letter', 'confirm_button'));
    }

    private function small(Words $words, string $title, string $text, ?string $button): array
    {
        $e = static fn (string $t): string => htmlspecialchars($t, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $html = '<!doctype html><html lang="'.$words->language.'" dir="'.($words->rtl() ? 'rtl' : 'ltr').'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">'
            .'<title>'.$e($title).'</title><link rel="stylesheet" href="/app.css"></head><body class="small"><main><h1>'.$e($title).'</h1>'.($text === '' ? '' : '<p>'.$e($text).'</p>')
            .($button === null ? '' : '<form method="post"><button>'.$e($button).'</button></form>').'</main></body></html>';

        return [200, ['Content-Type' => 'text/html; charset=utf-8', 'Cache-Control' => 'no-store', 'Referrer-Policy' => 'no-referrer', 'X-Content-Type-Options' => 'nosniff', 'Content-Security-Policy' => "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"], $html];
    }

    private static function text(array $in, string $key): string
    {
        return is_string($in[$key] ?? null) ? trim($in[$key]) : '';
    }

    private static function json(array $data, int $status = 200, array $headers = []): array
    {
        return [$status, $headers + ['Content-Type' => 'application/json; charset=utf-8', 'Cache-Control' => 'no-store', 'X-Content-Type-Options' => 'nosniff'], json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)];
    }
}
