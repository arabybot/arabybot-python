<?php

declare(strict_types=1);

use ArabyHost\DomainWatch as W;

spl_autoload_register(static function (string $class): void {
    $prefix = 'ArabyHost\\DomainWatch\\';
    if (str_starts_with($class, $prefix)) {
        require __DIR__.'/src/'.substr($class, strlen($prefix)).'.php';
    }
});

// The settings, the key and the data stay outside the web folder. See config.example.php.
$config = require getenv('DOMAIN_WATCH_CONFIG') ?: dirname(__DIR__).'/shopify-domain-watch-data/config.php';
ini_set('display_errors', '0');
ini_set('default_socket_timeout', '8');

$store = new W\Store($config['database']);
$net = new W\Net;
$links = new W\Links($config['url'], $config['link_key']);
$letters = new W\Letters($links, $config['from'], $config['handle']);
$checks = new W\Checks($net, new W\Registry($net, $store));

return (object) [
    'store' => $store, 'checks' => $checks, 'letters' => $letters,
    'web' => new W\App($config, $store, new W\Shopify($config['client_id'], $config['client_secret']), $checks, $links, $letters),
];
