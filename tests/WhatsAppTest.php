<?php

declare(strict_types=1);

namespace ArabyBot\Yii2\Tests;

use ArabyBot\ArabyBotException;
use Yii;

final class WhatsAppTest extends TestCase
{
    public function testATemplate(): void
    {
        $sent = $this->whatsapp()->sendTemplate('966501234567', 'order_shipped', ['سارة', 1042], ['reference' => 'order-1042-shipped']);

        self::assertSame(512, $sent['id']);
        self::assertSame('/api/v1/messages/template', $this->sent()[0]['path']);
        self::assertSame('Bearer abk_test', $this->sent()[0]['key']);
        self::assertEquals(
            ['to' => '966501234567', 'template' => 'order_shipped', 'variables' => ['سارة', 1042], 'reference' => 'order-1042-shipped'],
            $this->sent()[0]['body'],
        );
        self::assertStringContainsString('yii/' . Yii::getVersion(), $this->sent()[0]['agent']);
    }

    public function testDefaultsOfTheComponentAndOptionsOfTheMessage(): void
    {
        $whatsapp = $this->whatsapp();
        $whatsapp->language = 'ar';
        $whatsapp->from = '201000000000';
        $whatsapp->sendTemplate('966501234567', 'welcome');
        $whatsapp->sendTemplate('966501234567', 'welcome', [], ['language' => 'en', 'from' => null]);

        self::assertEquals(['to' => '966501234567', 'template' => 'welcome', 'language' => 'ar', 'from' => '201000000000'], $this->sent()[0]['body']);
        self::assertEquals(['to' => '966501234567', 'template' => 'welcome', 'language' => 'en'], $this->sent()[1]['body']);
    }

    public function testATextAndItsStatus(): void
    {
        $id = $this->whatsapp()->sendText('966501234567', 'Your order is ready.')['id'];

        self::assertSame(512, $id);
        self::assertSame('delivered', $this->whatsapp()->status(512));
        self::assertSame(['/api/v1/messages/text', '/api/v1/messages/512'], array_column($this->sent(), 'path'));
    }

    public function testARefusalIsAnException(): void
    {
        $this->answer(409, ['success' => false, 'error_code' => 'TEMPLATE_NOT_APPROVED', 'message_en' => 'Still in review.']);
        try {
            $this->whatsapp()->sendTemplate('966501234567', 'welcome');
            self::fail('Nothing was thrown.');
        } catch (ArabyBotException $e) {
            self::assertSame('TEMPLATE_NOT_APPROVED', $e->getErrorCode());
        }
    }

    public function testACode(): void
    {
        $id = $this->whatsapp()->sendCode('966501234567', ['lang' => 'ar']);

        self::assertSame('r-1', $id);
        self::assertTrue($this->whatsapp()->checkCode($id, ' 482913 ', $refusal));
        self::assertNull($refusal);
        // An Arabic keyboard writes these digits.
        self::assertTrue($this->whatsapp()->checkCode($id, '٤٨٢٩١٣'));
        self::assertFalse($this->whatsapp()->checkCode($id, '111111', $refusal));
        self::assertSame('invalid_code', $refusal);
    }

    public function testWhatIsNotACodeIsNotEvenAsked(): void
    {
        self::assertFalse($this->whatsapp()->checkCode('r-1', '', $refusal));
        self::assertFalse($this->whatsapp()->checkCode('r-1', '48291x'));
        self::assertSame('invalid_code', $refusal);
        self::assertSame([], $this->sent());
    }

    public function testOldAndUsedCodesAreRefusals(): void
    {
        foreach ([410 => 'expired', 429 => 'too_many_attempts', 404 => 'not_found'] as $status => $code) {
            $this->answer($status, ['success' => false, 'error_code' => $code, 'message' => '…']);
            self::assertFalse($this->whatsapp()->checkCode('r-1', '482913', $refusal));
            self::assertSame($code, $refusal);
        }
    }

    public function testAWrongKeyIsNotAWrongCode(): void
    {
        $this->whatsapp()->codeSecret = 'another';
        $this->expectExceptionMessage('The signature does not match.');
        $this->whatsapp()->checkCode('r-1', '482913');
    }
}
