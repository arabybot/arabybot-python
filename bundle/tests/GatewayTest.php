<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Tests;

use ArabyBot\ContaoWhatsapp\Gateway\WhatsappGateway;
use ArabyBot\ContaoWhatsapp\Message\Limits;
use ArabyBot\ContaoWhatsapp\Message\Sender;
use ArabyBot\ContaoWhatsapp\Parcel\WhatsappStamp;
use Contao\CoreBundle\InsertTag\InsertTagParser;
use Contao\CoreBundle\String\SimpleTokenParser;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\DependencyInjection\Container;
use Symfony\Component\ExpressionLanguage\ExpressionLanguage;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Terminal42\NotificationCenterBundle\Config\GatewayConfig;
use Terminal42\NotificationCenterBundle\Config\LanguageConfig;
use Terminal42\NotificationCenterBundle\Config\MessageConfig;
use Terminal42\NotificationCenterBundle\Gateway\AbstractGateway;
use Terminal42\NotificationCenterBundle\Parcel\Parcel;
use Terminal42\NotificationCenterBundle\Parcel\Stamp\GatewayConfigStamp;
use Terminal42\NotificationCenterBundle\Parcel\Stamp\LanguageConfigStamp;
use Terminal42\NotificationCenterBundle\Parcel\Stamp\TokenCollectionStamp;
use Terminal42\NotificationCenterBundle\Receipt\Receipt;
use Terminal42\NotificationCenterBundle\Token\Token;
use Terminal42\NotificationCenterBundle\Token\TokenCollection;

final class GatewayTest extends TestCase
{
    private const META = ['id' => 7, 'whatsapp_provider' => 'meta', 'whatsapp_token' => 'secret-token', 'whatsapp_phone_number_id' => '1055', 'whatsapp_country' => '49', 'whatsapp_per_number' => 3, 'whatsapp_per_hour' => 60];

    private const MESSAGE = ['whatsapp_to' => '+49 30 1234567, ##form_phone##', 'whatsapp_template' => 'new_enquiry', 'whatsapp_language' => 'de', 'whatsapp_variables' => "##form_name##\nPage: ##form_page##"];

    /** @var list<array{url: string, headers: array<string>, body: array<mixed>}> */
    private array $requests = [];

    private WhatsappGateway $gateway;

    protected function setUp(): void
    {
        $this->requests = [];
        $this->gateway = $this->gateway();
    }

    public function testSendsATemplateThroughMeta(): void
    {
        $receipt = $this->send(self::META, self::MESSAGE, ['form_phone' => '0170 1234567', 'form_name' => "Ada\nLovelace", 'form_page' => 'Kontakt']);

        $this->assertTrue($receipt->wasDelivered());
        $this->assertCount(2, $this->requests);
        $this->assertSame('https://graph.facebook.com/v27.0/1055/messages', $this->requests[0]['url']);
        $this->assertContains('Authorization: Bearer secret-token', $this->requests[0]['headers']);
        $this->assertSame([
            'messaging_product' => 'whatsapp',
            'to' => '49301234567',
            'type' => 'template',
            'template' => [
                'name' => 'new_enquiry',
                'language' => ['code' => 'de'],
                'components' => [['type' => 'body', 'parameters' => [
                    ['type' => 'text', 'text' => 'Ada Lovelace'],
                    ['type' => 'text', 'text' => 'Page: Kontakt'],
                ]]],
            ],
        ], $this->requests[0]['body']);
        $this->assertSame('491701234567', $this->requests[1]['body']['to']);
    }

    public function testSendsATemplateThroughArabyBot(): void
    {
        $receipt = $this->send(['whatsapp_provider' => 'arabybot', 'whatsapp_phone_number_id' => ''] + self::META, ['whatsapp_to' => '+201012345678'] + self::MESSAGE, ['form_name' => 'Ada', 'form_page' => 'Kontakt']);

        $this->assertTrue($receipt->wasDelivered());
        $this->assertSame('https://app.arabybot.com/api/v1/messages/template', $this->requests[0]['url']);
        $this->assertSame(['to' => '201012345678', 'template' => 'new_enquiry', 'language' => 'de', 'variables' => ['Ada', 'Page: Kontakt']], $this->requests[0]['body']);
    }

    public function testLeavesTheVariablesOutWhenThereAreNone(): void
    {
        $this->send(self::META, ['whatsapp_to' => '+49301234567', 'whatsapp_variables' => " \n"] + self::MESSAGE, []);

        $this->assertArrayNotHasKey('components', $this->requests[0]['body']['template']);
    }

    public function testAVisitorCannotAddRecipientsVariablesOrInsertTags(): void
    {
        $receipt = $this->send(self::META, ['whatsapp_to' => '##form_phone##'] + self::MESSAGE, ['form_phone' => '+4930111111,+4930222222', 'form_name' => 'x', 'form_page' => 'x']);

        $this->assertFalse($receipt->wasDelivered());
        $this->assertSame([], $this->requests);
        $this->assertStringContainsString('"##form_phone##" is not a phone number', $receipt->getException()->getMessage());

        $this->send(self::META, ['whatsapp_to' => '+49301234567', 'whatsapp_variables' => "{{page}}\n##form_name##"] + self::MESSAGE, ['form_name' => "{{page}}\nnew line"]);

        $this->assertSame(['[page]', '{{page}} new line'], array_column($this->requests[0]['body']['template']['components'][0]['parameters'], 'text'));
    }

    public function testStopsAtTheLimitOfANumber(): void
    {
        $tokens = ['form_phone' => '+491701234567', 'form_name' => 'x', 'form_page' => 'x'];
        $message = ['whatsapp_to' => '##form_phone##'] + self::MESSAGE;

        for ($i = 0; $i < 3; ++$i) {
            $this->assertTrue($this->send(self::META, $message, $tokens)->wasDelivered());
        }

        $receipt = $this->send(self::META, $message, $tokens);

        $this->assertFalse($receipt->wasDelivered());
        $this->assertCount(3, $this->requests);
        $this->assertStringContainsString('4917…67: This number already got 3 messages', $receipt->getException()->getMessage());

        // The owner's own number has no such limit.
        $this->assertTrue($this->send(self::META, ['whatsapp_to' => '+491701234567'] + self::MESSAGE, $tokens)->wasDelivered());
    }

    public function testStopsAtTheLimitOfAnHour(): void
    {
        $gateway = ['whatsapp_per_hour' => 2] + self::META;
        $message = ['whatsapp_to' => '+49301234567, +49301234568, +49301234569'] + self::MESSAGE;
        $receipt = $this->send($gateway, $message, []);

        $this->assertFalse($receipt->wasDelivered());
        $this->assertCount(2, $this->requests);
        $this->assertStringContainsString('2 messages an hour', $receipt->getException()->getMessage());

        // Without limits everything goes.
        $this->assertTrue($this->send(['whatsapp_per_hour' => 0, 'whatsapp_per_number' => 0] + self::META, $message, [])->wasDelivered());
    }

    public function testSaysWhyAMessageWasRefusedWithoutTheToken(): void
    {
        $this->gateway = $this->gateway(new MockResponse('{"error":{"message":"Invalid token secret-token.\nTry again"}}', ['http_code' => 401]));
        $receipt = $this->send(self::META, ['whatsapp_to' => '+49301234567'] + self::MESSAGE, []);
        $said = $receipt->getException()->getMessage();

        $this->assertStringContainsString('4930…67: Meta answered HTTP 401: Invalid token …. Try again', $said);
        $this->assertStringNotContainsString('secret-token', $said);
        $this->assertStringNotContainsString('49301234567', $said);

        $this->gateway = $this->gateway(new MockResponse('{"message_en":"The template is not approved yet."}', ['http_code' => 422]));
        $receipt = $this->send(['whatsapp_provider' => 'arabybot'] + self::META, ['whatsapp_to' => '+49301234567'] + self::MESSAGE, []);
        $this->assertStringContainsString('ArabyBot answered HTTP 422: The template is not approved yet', $receipt->getException()->getMessage());

        $this->gateway = $this->gateway(new MockResponse('', ['error' => 'no route to secret-token']));
        $receipt = $this->send(self::META, ['whatsapp_to' => '+49301234567'] + self::MESSAGE, []);
        $this->assertStringContainsString('Meta could not be reached', $receipt->getException()->getMessage());
        $this->assertStringNotContainsString('secret-token', $receipt->getException()->getMessage());
    }

    public function testSaysWhatIsMissing(): void
    {
        $cases = [
            ['the gateway has no access token', ['whatsapp_token' => null], []],
            ['the gateway has no phone number ID', ['whatsapp_phone_number_id' => ''], []],
            ['the message has no template name', [], ['whatsapp_template' => '']],
            ['the message has no template language', [], ['whatsapp_language' => '']],
            ['there is no phone number to send to', [], ['whatsapp_to' => '##form_phone##']],
        ];

        foreach ($cases as [$why, $gateway, $message]) {
            $receipt = $this->send($gateway + self::META, $message + self::MESSAGE, ['form_phone' => '']);
            $this->assertFalse($receipt->wasDelivered());
            $this->assertStringContainsString($why, $receipt->getException()->getMessage());
        }

        $this->assertSame([], $this->requests);
    }

    public function testReadsTheTokenFromTheEnvironment(): void
    {
        $_SERVER['WHATSAPP_ACCESS_TOKEN'] = 'from-the-file';

        try {
            $this->send(['whatsapp_token' => null] + self::META, ['whatsapp_to' => '+49301234567'] + self::MESSAGE, []);
        } finally {
            unset($_SERVER['WHATSAPP_ACCESS_TOKEN']);
        }

        $this->assertContains('Authorization: Bearer from-the-file', $this->requests[0]['headers']);
    }

    public function testTheStampSurvivesStorage(): void
    {
        $stamp = new WhatsappStamp([['phone' => '49301234567', 'visitor' => true]], ['x'], 'new_enquiry', 'de', ['Ada']);

        $this->assertEquals($stamp, WhatsappStamp::fromArray(json_decode(json_encode($stamp->toArray()), true)));
    }

    /**
     * @param array<string, mixed>  $gateway
     * @param array<string, mixed>  $message
     * @param array<string, string> $tokens
     */
    private function send(array $gateway, array $message, array $tokens): Receipt
    {
        $collection = new TokenCollection();

        foreach ($tokens as $name => $value) {
            $collection->addToken(Token::fromValue($name, $value));
        }

        $parcel = (new Parcel(MessageConfig::fromArray([])))
            ->withStamp(new GatewayConfigStamp(GatewayConfig::fromArray($gateway)))
            ->withStamp(new LanguageConfigStamp(LanguageConfig::fromArray($message)))
            ->withStamp(new TokenCollectionStamp($collection))
        ;

        return $this->gateway->sendParcel($this->gateway->sealParcel($parcel));
    }

    private function gateway(MockResponse|null $answer = null): WhatsappGateway
    {
        $client = new MockHttpClient(function (string $method, string $url, array $options) use ($answer): MockResponse {
            $this->assertSame('POST', $method);
            $this->requests[] = ['url' => $url, 'headers' => $options['headers'], 'body' => json_decode($options['body'], true)];

            return $answer ?? new MockResponse('{}');
        });

        $insertTags = $this->createStub(InsertTagParser::class);
        $insertTags->method('replaceInline')->willReturnCallback(static fn (string $text): string => preg_replace('/\{\{(\w+)\}\}/', '[$1]', $text));

        $container = new Container();
        $container->set(AbstractGateway::SERVICE_NAME_SIMPLE_TOKEN_PARSER, new SimpleTokenParser(new ExpressionLanguage()));
        $container->set(AbstractGateway::SERVICE_NAME_INSERT_TAG_PARSER, $insertTags);

        $gateway = new WhatsappGateway(new Sender($client), new Limits(new ArrayAdapter()));
        $gateway->setContainer($container);

        return $gateway;
    }
}
