<?php

declare(strict_types=1);

namespace ArabyBot\Yii2;

use ArabyBot\ArabyBotException;
use Closure;
use Throwable;
use Yii;
use yii\base\InvalidConfigException;
use yii\di\Instance;
use yii\helpers\VarDumper;
use yii\log\Logger;
use yii\log\LogRuntimeException;
use yii\log\Target;

/**
 * Reports errors on WhatsApp, a few an hour at most. What was held back is counted in the next message.
 *
 * ```php
 * 'log' => [
 *     'targets' => [
 *         [
 *             'class' => \ArabyBot\Yii2\LogTarget::class,
 *             'to' => ['966501234567'],
 *             'template' => 'server_error',
 *         ],
 *     ],
 * ],
 * ```
 *
 * Without `variables`, the template takes three: the application's name, the error, and how many more there were.
 */
class LogTarget extends Target
{
    /** @var string[] nothing about the request or its visitor goes into a message */
    public $logVars = [];

    /** @var string[] pages that were not found and forms that were refused: errors for Yii, and robots cause many */
    public $except = ['yii\web\HttpException:4*'];

    /** @var WhatsApp|string|array<string, mixed> the component, its name, or its configuration */
    public WhatsApp|string|array $whatsapp = 'whatsapp';

    /** @var string[] the numbers to write to, with their country codes */
    public array $to = [];

    /** The approved template's name. */
    public string $template = '';

    /** The template's language; the component's when it is null. */
    public ?string $language = null;

    /**
     * The template's values, when it does not take the three of this class:
     * `function (string $error, int $more, array $message): array`. `$message` is Yii's own log message.
     */
    public ?Closure $variables = null;

    /** How many messages may go to each number within {@see $period}. */
    public int $limit = 3;

    /** In seconds. The same error is reported once in this time. */
    public int $period = 3600;

    /** Where the limit is kept. All processes of one server share it; a second server counts for itself. */
    public string $stateFile = '@runtime/whatsapp-log.json';

    /** How long a message may hold up the request that failed, in milliseconds. */
    public int $timeout = 5000;

    public function init(): void
    {
        parent::init();
        if ($this->to === [] || $this->template === '') {
            throw new InvalidConfigException(static::class . ' needs "to" and "template".');
        }
        if ($this->limit < 1 || $this->period < 1) {
            throw new InvalidConfigException(static::class . ' needs a "limit" and a "period" of at least 1.');
        }
        if ($this->getLevels() === 0) {
            $this->setLevels(['error']);
        }
        $this->whatsapp = Instance::ensure($this->whatsapp, WhatsApp::class);
    }

    /**
     * @throws LogRuntimeException when a message did not leave; Yii writes it to the other targets
     */
    public function export(): void
    {
        /** @var array<int, array<int, mixed>> $messages */
        $messages = $this->messages;
        $taken = $this->take($messages);
        if ($taken === null) {
            return;
        }
        [$message, $more] = $taken;
        $error = $this->describe($message);
        $body = [
            'template' => $this->template,
            'variables' => $this->variables !== null
                ? ($this->variables)($error, $more, $message)
                : [self::line(Yii::$app->name ?? 'Yii', 60), $error, (string) $more],
        ];
        $body += array_filter(['language' => $this->language ?? $this->component()->language, 'from' => $this->component()->from]);

        // A client that never waits: this runs at the end of a request that already failed.
        $client = $this->component()->createClient(['timeout' => $this->timeout, 'max_retries' => 0]);
        $failed = [];
        foreach ($this->to as $number) {
            try {
                $client->whatsapp->sendTemplate(['to' => $number] + $body);
            } catch (ArabyBotException $e) {
                $failed[] = $e->getErrorCode() . ': ' . $e->getMessage();
            }
        }
        if ($failed !== []) {
            throw new LogRuntimeException('An error was not reported on WhatsApp. ' . implode(' ', array_unique($failed)));
        }
    }

    /**
     * One line about a log message: the first line of its text, without line breaks, which WhatsApp refuses in a value.
     *
     * @param array<int, mixed> $message
     */
    protected function describe(array $message): string
    {
        $text = $message[0] ?? '';
        if ($text instanceof Throwable) {
            $class = substr((string) strrchr('\\' . $text::class, '\\'), 1);
            $text = $class . ': ' . strtok($text->getMessage(), "\r\n");
        } elseif (!is_string($text)) {
            $text = VarDumper::export($text);
        } else {
            $text = (string) strtok($text, "\r\n");
        }
        $line = self::line($text, 200);

        return $line !== '' ? $line : self::line(self::category($message), 200);
    }

    /**
     * @param array<int, mixed> $message
     */
    private static function category(array $message): string
    {
        return is_string($message[2] ?? null) ? $message[2] : 'application';
    }

    private static function line(string $text, int $length): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', mb_scrub($text)));

        return mb_strlen($text) > $length ? mb_substr($text, 0, $length - 1) . '…' : $text;
    }

    /**
     * What makes two errors the same: where they were thrown, or their text without its numbers.
     *
     * @param array<int, mixed> $message
     */
    private function keyOf(array $message): string
    {
        $text = $message[0] ?? null;
        $same = $text instanceof Throwable
            ? $text::class . $text->getFile() . $text->getLine()
            : self::category($message) . preg_replace('/\d+/', '#', $this->describe($message));

        return substr(sha1($same), 0, 16);
    }

    /**
     * Takes one of the free places, under a lock that all processes of this server share, before anything is sent.
     *
     * @param array<int, array<int, mixed>> $messages
     *
     * @return array{array<int, mixed>, int}|null the message to report and how many more there were, or null
     */
    private function take(array $messages): ?array
    {
        $file = @fopen((string) Yii::getAlias($this->stateFile), 'c+');
        if ($file === false || !flock($file, LOCK_EX)) {
            // Without the count nothing is sent: silence is better than a message for every failing request.
            throw new LogRuntimeException("$this->stateFile cannot be written, so no error is reported on WhatsApp.");
        }
        try {
            $state = json_decode((string) stream_get_contents($file), true);
            $state = is_array($state) ? $state : [];
            $since = time() - $this->period;
            $told = array_filter(is_array($state['told'] ?? null) ? $state['told'] : [], static fn (mixed $at): bool => is_int($at) && $at > $since);
            $held = is_int($state['held'] ?? null) ? $state['held'] : 0;

            $taken = null;
            foreach (count($told) < $this->limit ? $messages : [] as $message) {
                $key = $this->keyOf($message);
                if (!isset($told[$key])) {
                    $told[$key] = time();
                    $taken = [$message, $held + count($messages) - 1];
                    break;
                }
            }
            $state = json_encode(['told' => $told, 'held' => $taken === null ? $held + count($messages) : 0], JSON_THROW_ON_ERROR);
            if (!rewind($file) || fwrite($file, $state) !== strlen($state) || !ftruncate($file, strlen($state)) || !fflush($file)) {
                throw new LogRuntimeException("$this->stateFile cannot be written, so no error is reported on WhatsApp.");
            }

            return $taken;
        } finally {
            flock($file, LOCK_UN);
            fclose($file);
        }
    }

    private function component(): WhatsApp
    {
        return $this->whatsapp instanceof WhatsApp ? $this->whatsapp : throw new InvalidConfigException('init() did not run.');
    }
}
