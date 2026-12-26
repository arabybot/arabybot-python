<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

/** The same notification over real HTTP, to a server that stands in for the API. */
final class HttpTest extends TestCase
{
    public function testWhatTheServerReceives(): void
    {
        $file = (string) tempnam(sys_get_temp_dir(), 'whatsapp');
        $server = proc_open([PHP_BINARY, '-S', '127.0.0.1:8097', __DIR__ . '/fake-api.php'], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, null, ['FAKE_API' => $file]);
        self::assertIsResource($server);
        for ($i = 0; $i < 100 && @fsockopen('127.0.0.1', 8097) === false; $i++) {
            usleep(50_000);
        }
        try {
            config(['arabybot.send_key' => 'abk_test', 'arabybot.base_url' => 'http://127.0.0.1:8097']);
            Customer::create(['name' => 'سارة', 'phone' => '201001234567'])->notify(new OrderShipped('1042'));
        } finally {
            proc_terminate($server);
            proc_close($server);
        }
        $request = json_decode((string) file_get_contents($file), true);

        self::assertIsArray($request);
        self::assertSame('/api/v1/messages/template', $request['path']);
        self::assertSame('Bearer abk_test', $request['key']);
        self::assertSame(['سارة', '1042'], $request['body']['variables']);
    }
}
