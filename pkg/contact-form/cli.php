<?php
// php cli.php password | key | test | chores
namespace ArabyBot\ContactForm;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/lib.php';

$ask = static function (string $what): string {
    fwrite(STDERR, $what . ': ');
    $hide = stream_isatty(STDIN) && DIRECTORY_SEPARATOR === '/';
    if ($hide) {
        shell_exec('stty -echo');
    }
    $s = trim((string) fgets(STDIN));
    if ($hide) {
        shell_exec('stty echo');
        fwrite(STDERR, "\n");
    }
    return $s;
};

try {
    switch ($argv[1] ?? '') {
        case 'password':
            $p = $ask('New password for the messages page');
            if (mb_strlen($p) < 10) {
                throw new \RuntimeException('take at least 10 characters');
            }
            echo "    'password_hash' => '" . password_hash($p, PASSWORD_DEFAULT) . "',\n";
            break;
        case 'key':
            $wrong = (new App(__DIR__))->saveKey($ask('Akismet key'));
            if ($wrong !== null) {
                throw new \RuntimeException($wrong);
            }
            echo "saved\n";
            break;
        case 'test':
            $app = new App(__DIR__);
            $to = (array) $app->config->get('whatsapp_to');
            if ($app->config->get('whatsapp_key') === '' || !$to) {
                throw new \RuntimeException('whatsapp_key and whatsapp_to are not both set in config.php');
            }
            foreach ($to as $n) {
                echo $app->whatsapp(['id' => Store::id(), 'fields' => ['name' => 'Test', 'message' => 'The contact form can reach you.']], (string) $n), "\n";
            }
            break;
        case 'chores':
            [$asked, $gone] = (new App(__DIR__))->chores();
            if ($asked || $gone) {
                echo "asked Akismet again: $asked, deleted: $gone\n";
            }
            break;
        default:
            echo "php cli.php password   makes the password line for config.php\n"
               . "php cli.php key        checks your Akismet key and saves it\n"
               . "php cli.php test       sends one real WhatsApp message to you\n"
               . "php cli.php chores     asks Akismet again where it wants that, deletes old messages (for cron)\n";
    }
} catch (\Throwable $e) {
    fwrite(STDERR, $e->getMessage() . "\n");
    exit(1);
}
