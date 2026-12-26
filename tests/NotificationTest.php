<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\ArabyBotException;
use ArabyBot\Laravel\Facades\ArabyBot;
use ArabyBot\Laravel\Notifications\ArabyBotMessage;
use ArabyBot\LaravelWhatsApp\Facades\WhatsApp;
use ArabyBot\LaravelWhatsApp\WhatsAppChannel;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Notifications\Notification;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\Notification as Notifications;
use Illuminate\Support\Facades\Queue;
use LogicException;
use PHPUnit\Framework\AssertionFailedError;

final class NotificationTest extends TestCase
{
    public function testATemplateReachesTheCustomer(): void
    {
        $whatsapp = WhatsApp::fake();
        config(['arabybot.country' => 'SA', 'arabybot.from' => '201000000000']);
        Customer::create(['name' => 'سارة', 'phone' => '٠٥٠ ١٢٣ ٤٥٦٧'])->notify(new OrderShipped('1042'));

        $whatsapp->assertSentTo('+966 50 123 4567', 'order_shipped');
        $message = $whatsapp->messages()->sole();
        self::assertMatchesRegularExpression('/^[0-9a-f-]{36}$/', (string) $message['reference']);
        unset($message['reference']);
        self::assertEquals(['to' => '966501234567', 'template' => 'order_shipped', 'language' => 'ar', 'variables' => ['سارة', '1042'], 'from' => '201000000000'], $message);
    }

    public function testASecondTryOfTheQueueHasTheSameReference(): void
    {
        $whatsapp = WhatsApp::fake();
        Queue::fake();
        Customer::create(['name' => 'Sara', 'phone' => '966501234567'])->notify(new OrderShipped('1042'));
        $job = Queue::pushed(SendQueuedNotifications::class)->sole();
        $job->handle($this->app->make(ChannelManager::class));
        unserialize(serialize($job))->handle($this->app->make(ChannelManager::class));

        $whatsapp->assertSentCount(2);
        self::assertCount(1, $whatsapp->messages()->pluck('reference')->unique(), 'the API sends one message for one reference');
    }

    public function testNumbersThatAreNotArabStayAsTheyAre(): void
    {
        $whatsapp = WhatsApp::fake();
        Notifications::route('whatsapp', '+33612345678')->notify(new OrderShipped('1042'));

        self::assertSame('+33612345678', $whatsapp->messages()->sole()['to']);
    }

    public function testNobodyAndNothingToSend(): void
    {
        $whatsapp = WhatsApp::fake();
        Customer::create(['name' => 'Sara', 'phone' => null])->notify(new OrderShipped('1042'));
        Customer::create(['name' => 'Sara', 'phone' => '966501234567'])->notify(new OrderShipped('1042', wanted: false));

        $whatsapp->assertNothingSent();
    }

    public function testTheClassNameWorksInVia(): void
    {
        $whatsapp = WhatsApp::fake();
        Customer::create(['phone' => '+20 0100 123 4567'])->notify(new class () extends Notification {
            /**
             * @return list<string>
             */
            public function via(): array
            {
                return [WhatsAppChannel::class];
            }

            public function toWhatsApp(): ArabyBotMessage
            {
                return ArabyBotMessage::text('Your order is ready.')->reference('order-1');
            }
        });

        self::assertEquals(['to' => '201001234567', 'text' => 'Your order is ready.', 'reference' => 'order-1'], $whatsapp->messages()->sole());
    }

    public function testAForgottenMethodIsNamed(): void
    {
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('has no toWhatsApp() method');
        Customer::create(['phone' => '201001234567'])->notify(new class () extends Notification {
            /**
             * @return list<string>
             */
            public function via(): array
            {
                return ['whatsapp'];
            }
        });
    }

    public function testARefusalFailsTheNotification(): void
    {
        WhatsApp::fake()->refuse('TEMPLATE_NOT_APPROVED');
        try {
            Customer::create(['phone' => '201001234567'])->notify(new OrderShipped('1042'));
            self::fail('Nothing was thrown.');
        } catch (ArabyBotException $e) {
            self::assertSame('TEMPLATE_NOT_APPROVED', $e->getErrorCode());
        }
    }

    public function testTheFakeCatchesEverythingAlsoWhatWasResolvedBefore(): void
    {
        config(['arabybot.send_key' => 'abk_real', 'arabybot.base_url' => 'http://127.0.0.1:1']);
        $this->app->make(ChannelManager::class)->driver('whatsapp');
        ArabyBot::whatsapp();

        $whatsapp = WhatsApp::fake();
        WhatsApp::sendTemplate(['to' => '201001234567', 'template' => 'welcome']);
        ArabyBot::whatsapp()->sendText(['to' => '201001234567', 'text' => 'Hello']);
        Customer::create(['phone' => '201001234567'])->notify(new OrderShipped('1042'));

        $whatsapp->assertSentCount(3);
        $whatsapp->assertSent('welcome');
        $whatsapp->assertSent('order_shipped', fn (array $message): bool => $message['variables'][1] === '1042');
        $whatsapp->assertNotSent('order_shipped', fn (array $message): bool => $message['variables'][1] === '1043');
    }

    public function testAFailedAssertionSaysWhatWasSent(): void
    {
        $whatsapp = WhatsApp::fake();
        WhatsApp::sendTemplate(['to' => '201001234567', 'template' => 'welcome']);

        $this->expectException(AssertionFailedError::class);
        $this->expectExceptionMessage('The template "order_shipped" was not sent. Sent: {"to":"201001234567","template":"welcome"}');
        $whatsapp->assertSent('order_shipped');
    }
}
