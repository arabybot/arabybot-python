<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\LaravelWhatsApp\Http\VerifyWebhook;
use ArabyBot\LaravelWhatsApp\WebhookReceived;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;

final class WebhookTest extends TestCase
{
    private const BODY = '{"event":"order.created","order":{"number":"1042","customer":{"name":"سارة"}}}';

    protected function defineEnvironment($app): void
    {
        $app['config']->set(['arabybot.webhook_secret' => 'whsec_test', 'arabybot.otp_secret' => 'sk_otp_test', 'app.key' => str_repeat('k', 32)]);
    }

    protected function defineWebRoutes($router): void
    {
        $router->arabybotWebhook('/hooks/orders')->name('orders');
        $router->arabybotWebhook('/hooks/codes', 'codes');
    }

    /**
     * @param array<string, string> $headers
     *
     * @return TestResponse<\Illuminate\Http\Response>
     */
    private function send(string $uri, string $body, array $headers): TestResponse
    {
        return $this->call('POST', $uri, server: $this->transformHeadersToServerVars($headers), content: $body);
    }

    /**
     * @return array<string, string>
     */
    private static function signed(string $body, ?int $at = null, string $delivery = 'd-1'): array
    {
        $at ??= time();

        return ['X-ArabyBot-Delivery' => $delivery, 'X-ArabyBot-Timestamp' => (string) $at, 'X-ArabyBot-Signature' => 'sha256=' . hash_hmac('sha256', "$at.$body", 'whsec_test')];
    }

    public function testASignedOrderBecomesAnEvent(): void
    {
        Event::fake([WebhookReceived::class]);
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY))->assertNoContent();

        Event::assertDispatched(WebhookReceived::class, function (WebhookReceived $webhook): bool {
            self::assertSame(['order.created', 'd-1'], [$webhook->name, $webhook->delivery]);
            self::assertSame(json_decode(self::BODY, true), $webhook->data);

            return true;
        });
    }

    /**
     * @param array<string, string> $headers
     */
    #[DataProvider('refused')]
    public function testWhatIsRefused(array $headers): void
    {
        Event::fake([WebhookReceived::class]);
        $this->send('/hooks/orders', self::BODY, $headers)->assertStatus(400);

        Event::assertNotDispatched(WebhookReceived::class);
    }

    /**
     * @return array<string, array{array<string, string>}>
     */
    public static function refused(): array
    {
        return [
            'no signature' => [[]],
            'a changed order' => [self::signed('{"event":"order.created","order":{"number":"1"}}')],
            'an old request' => [self::signed(self::BODY, time() - 301)],
        ];
    }

    public function testTheSameDeliveryArrivesOnce(): void
    {
        Event::fake([WebhookReceived::class]);
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY))->assertNoContent();
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY, time() - 60))->assertNoContent();
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY, delivery: 'd-2'))->assertNoContent();

        Event::assertDispatchedTimes(WebhookReceived::class, 2);
    }

    public function testAfterAFailureTheNextDeliveryIsHeard(): void
    {
        $heard = 0;
        Event::listen(function (WebhookReceived $webhook) use (&$heard): void {
            if (++$heard === 1) {
                throw new RuntimeException('The database is away.');
            }
        });
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY))->assertStatus(500);
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY))->assertNoContent();

        self::assertSame(2, $heard);
    }

    public function testCodesAreSignedWithTheirOwnSecret(): void
    {
        Event::fake([WebhookReceived::class]);
        $body = '{"event":"otp.verified","request_id":"r-1"}';
        $this->send('/hooks/codes', $body, ['X-ArabyBot-Signature' => 'sha256=' . hash_hmac('sha256', $body, 'sk_otp_test')])->assertNoContent();
        $this->send('/hooks/codes', $body, self::signed($body))->assertStatus(400);

        Event::assertDispatchedTimes(WebhookReceived::class, 1);
    }

    public function testNothingPassesWithoutASecret(): void
    {
        config(['arabybot.webhook_secret' => null]);
        $this->withoutExceptionHandling();
        $this->expectExceptionMessage('The setting arabybot.webhook_secret is empty');
        $this->send('/hooks/orders', self::BODY, self::signed(self::BODY));
    }

    public function testNoSessionAndNoCsrfCheck(): void
    {
        $route = Route::getRoutes()->getByName('orders');
        self::assertNotNull($route);

        self::assertSame([VerifyWebhook::class . ':store,arabybot.webhook_secret'], Route::gatherRouteMiddleware($route));
    }
}
