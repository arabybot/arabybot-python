<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Message;

use Symfony\Contracts\HttpClient\Exception\ExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Sends one approved template, straight to Meta's Cloud API or through ArabyBot.
 */
final class Sender
{
    public const META = 'https://graph.facebook.com/v27.0';

    public const ARABYBOT = 'https://app.arabybot.com/api/v1';

    private const TIMEOUT = 8;

    public function __construct(private readonly HttpClientInterface $client)
    {
    }

    /**
     * @param list<string> $variables
     *
     * @return string nothing when it was accepted, or the reason it was not
     */
    public function send(string $provider, string $token, string $phoneNumberId, string $phone, string $template, string $language, array $variables): string
    {
        $meta = 'arabybot' !== $provider;
        $name = $meta ? 'Meta' : 'ArabyBot';

        if ($meta) {
            $address = self::META.'/'.$phoneNumberId.'/messages';
            $body = [
                'messaging_product' => 'whatsapp',
                'to' => $phone,
                'type' => 'template',
                'template' => ['name' => $template, 'language' => ['code' => $language]],
            ];

            if ([] !== $variables) {
                $body['template']['components'] = [[
                    'type' => 'body',
                    'parameters' => array_map(static fn (string $text): array => ['type' => 'text', 'text' => $text], $variables),
                ]];
            }
        } else {
            $address = self::ARABYBOT.'/messages/template';
            $body = ['to' => $phone, 'template' => $template, 'language' => $language, 'variables' => $variables];
        }

        try {
            $response = $this->client->request('POST', $address, [
                'auth_bearer' => $token,
                'json' => $body,
                'timeout' => self::TIMEOUT,
                'max_duration' => self::TIMEOUT,
                'max_redirects' => 0,
            ]);
            $status = $response->getStatusCode();
            $answer = json_decode($response->getContent(false), true);
        } catch (ExceptionInterface) {
            return $name.' could not be reached';
        }

        if ($status >= 200 && $status < 300) {
            return '';
        }

        $answer = \is_array($answer) ? $answer : [];
        $reason = $meta
            ? ($answer['error']['message'] ?? '')
            : ($answer['message_en'] ?? $answer['message'] ?? $answer['error_code'] ?? '');
        // Meta repeats the token in some of its errors, and this ends in the system log.
        $reason = \is_string($reason) ? str_replace($token, '…', $reason) : '';

        return $name.' answered HTTP '.$status.('' === $reason ? '' : ': '.rtrim(mb_substr(Text::variable($reason), 0, 300), '.'));
    }
}
