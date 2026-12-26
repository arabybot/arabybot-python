<?php

declare(strict_types=1);

namespace ArabyBot\Yii2\Tests;

use ArabyBot\Yii2\WhatsApp;
use Yii;
use yii\web\Application;

/** One Yii application and one stand-in for the API, on a real port, for each test class. */
abstract class TestCase extends \PHPUnit\Framework\TestCase
{
    private const PORT = 8099;

    protected static string $folder;

    /** @var resource|null */
    private static $server = null;

    public static function setUpBeforeClass(): void
    {
        self::$folder = sys_get_temp_dir() . '/yii2-whatsapp-' . getmypid();
        @mkdir(self::$folder);
        $server = proc_open(
            [PHP_BINARY, '-S', '127.0.0.1:' . self::PORT, __DIR__ . '/fake-api.php'],
            [1 => ['file', '/dev/null', 'w'], 2 => ['file', self::$folder . '/server.log', 'w']],
            $pipes,
            null,
            ['FAKE_API' => self::$folder, 'PHP_CLI_SERVER_WORKERS' => '4', 'PATH' => (string) getenv('PATH')],
        );
        self::assertIsResource($server);
        self::$server = $server;
        for ($i = 0; $i < 100 && @fsockopen('127.0.0.1', self::PORT) === false; $i++) {
            usleep(50_000);
        }
    }

    public static function tearDownAfterClass(): void
    {
        if (self::$server !== null) {
            proc_terminate(self::$server);
            proc_close(self::$server);
            self::$server = null;
        }
    }

    protected function setUp(): void
    {
        foreach (['requests.jsonl', 'answer.json', 'whatsapp-log.json'] as $file) {
            @unlink(self::$folder . '/' . $file);
        }
        self::application(self::$folder);
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        restore_exception_handler();
        Yii::$app = null;
    }

    /**
     * @param array<string, mixed> $components
     */
    public static function application(string $folder, array $components = []): Application
    {
        return new Application([
            'id' => 'shop',
            'name' => 'Nile Shop',
            'basePath' => __DIR__,
            'runtimePath' => $folder,
            'vendorPath' => dirname(__DIR__) . '/vendor',
            'controllerMap' => ['hooks' => HooksController::class],
            'components' => $components + [
                'request' => ['cookieValidationKey' => 'test', 'scriptFile' => __FILE__, 'scriptUrl' => '/index.php'],
                'whatsapp' => [
                    'class' => WhatsApp::class,
                    'sendKey' => 'abk_test',
                    'codePublicKey' => 'ab_otp_test',
                    'codeSecret' => 'sk_otp_test',
                    'clientOptions' => ['base_url' => 'http://127.0.0.1:' . self::PORT],
                ],
            ],
        ]);
    }

    protected function whatsapp(): WhatsApp
    {
        $component = Yii::$app->get('whatsapp');
        self::assertInstanceOf(WhatsApp::class, $component);

        return $component;
    }

    /**
     * @param array<string, mixed> $body
     */
    protected function answer(int $status, array $body): void
    {
        file_put_contents(self::$folder . '/answer.json', json_encode(['status' => $status, 'body' => $body]));
    }

    /**
     * @return list<array{path: string, key: string, body: array<string, mixed>, agent: string}> what reached the server
     */
    protected function sent(): array
    {
        $lines = @file(self::$folder . '/requests.jsonl', FILE_IGNORE_NEW_LINES) ?: [];

        /** @var list<array{path: string, key: string, body: array<string, mixed>, agent: string}> */
        return array_map(static fn (string $line): mixed => json_decode($line, true), $lines);
    }
}
