<?php

declare(strict_types=1);

namespace ArabyBot\Yii2\Tests;

use ArabyBot\Yii2\WebhookFilter;
use PHPUnit\Framework\Attributes\DataProvider;
use Yii;
use yii\base\InvalidConfigException;
use yii\web\BadRequestHttpException;
use yii\web\Request;

final class WebhookFilterTest extends TestCase
{
    private const BODY = '{"event":"order.created","order":{"number":"1042","customer":{"name":"سارة"}}}';

    protected function setUp(): void
    {
        parent::setUp();
        $_SERVER['REQUEST_METHOD'] = 'POST';
        HooksController::$filter = [];
    }

    protected function tearDown(): void
    {
        unset($_SERVER['REQUEST_METHOD']);
        parent::tearDown();
    }

    /**
     * @param array<string, string> $headers
     */
    private function post(string $route, string $body, array $headers): mixed
    {
        $request = Yii::$app->getRequest();
        self::assertInstanceOf(Request::class, $request);
        $request->setRawBody($body);
        foreach ($headers as $name => $value) {
            $request->getHeaders()->set($name, $value);
        }

        return Yii::$app->runAction($route);
    }

    /**
     * @return array<string, string>
     */
    private static function signed(string $body, ?int $at = null): array
    {
        $at ??= time();

        return ['X-ArabyBot-Timestamp' => (string) $at, 'X-ArabyBot-Signature' => 'sha256=' . hash_hmac('sha256', "$at.$body", HooksController::SECRET)];
    }

    public function testASignedOrderArrives(): void
    {
        $event = $this->post('hooks/orders', self::BODY, self::signed(self::BODY));

        self::assertSame(json_decode(self::BODY, true), $event);
    }

    /**
     * @param array<string, string> $headers
     */
    #[DataProvider('refused')]
    public function testWhatIsRefused(array $headers): void
    {
        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('The signature is missing, wrong or too old.');
        $this->post('hooks/orders', self::BODY, $headers);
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
            'a time that is not one' => [['X-ArabyBot-Timestamp' => 'now'] + self::signed(self::BODY)],
        ];
    }

    public function testOtherActionsKeepTheirCsrfCheck(): void
    {
        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('Unable to verify your data submission.');
        $this->post('hooks/form', self::BODY, self::signed(self::BODY));
    }

    public function testCodesAreSignedWithoutATime(): void
    {
        HooksController::$filter = ['source' => WebhookFilter::CODES];
        $body = '{"event":"otp.verified","request_id":"r-1"}';
        $event = $this->post('hooks/orders', $body, ['X-ArabyBot-Signature' => 'sha256=' . hash_hmac('sha256', $body, HooksController::SECRET)]);

        self::assertSame(['event' => 'otp.verified', 'request_id' => 'r-1'], $event);
    }

    public function testNothingPassesWithoutASecret(): void
    {
        $filter = new WebhookFilter(['secret' => static fn (): string => '']);
        $this->expectException(InvalidConfigException::class);
        $filter->beforeAction((new HooksController('hooks', Yii::$app))->createAction('orders'));
    }
}
