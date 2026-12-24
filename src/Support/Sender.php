<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

namespace ArabyBot\Plugin\System\ArabybotChat\Support;

use Joomla\Http\HttpFactory;
use Joomla\Registry\Registry;

\defined('_JEXEC') or die;

/**
 * Sends one template message, straight to Meta's Cloud API or through ArabyBot.
 */
final class Sender
{
    private const META     = 'https://graph.facebook.com/v27.0';
    private const ARABYBOT = 'https://app.arabybot.com/api/v1';
    private const TIMEOUT  = 8;

    public function __construct(private Registry $settings)
    {
    }

    /**
     * @param string[] $variables of the template, in order
     *
     * @return string nothing when it was accepted, or the reason it was not
     */
    public function send(string $phone, array $variables): string
    {
        $meta     = $this->settings->get('provider', 'arabybot') === 'meta';
        $token    = trim((string) $this->settings->get($meta ? 'meta_token' : 'send_key', ''));
        $template = trim((string) $this->settings->get('template', ''));
        $language = trim((string) $this->settings->get('template_language', '')) ?: 'en';

        if ($token === '' || $template === '') {
            return $token === '' ? 'The key is missing in the settings.' : 'The name of the template is missing in the settings.';
        }

        if ($meta) {
            $from = preg_replace('/\D+/', '', (string) $this->settings->get('phone_number_id', ''));

            if ($from === '') {
                return 'The phone number ID is missing in the settings.';
            }

            $address = self::META . '/' . $from . '/messages';
            $body    = [
                'messaging_product' => 'whatsapp',
                'to'                => $phone,
                'type'              => 'template',
                'template'          => [
                    'name'       => $template,
                    'language'   => ['code' => $language],
                    'components' => [['type' => 'body', 'parameters' => array_map(static fn ($text) => ['type' => 'text', 'text' => $text], $variables)]],
                ],
            ];
        } else {
            $address = self::ARABYBOT . '/messages/template';
            $body    = ['to' => $phone, 'template' => $template, 'language' => $language, 'variables' => $variables];
        }

        // Another address is only for the tests.
        $test    = getenv('ARABYBOT_CHAT_API');
        $address = $test ? str_replace([self::META, self::ARABYBOT], rtrim($test, '/'), $address) : $address;
        $who     = $meta ? 'Meta' : 'ArabyBot';

        try {
            $answer = (new HttpFactory())->getHttp()->post(
                $address,
                json_encode($body, JSON_THROW_ON_ERROR),
                ['Content-Type' => 'application/json', 'Authorization' => 'Bearer ' . $token],
                self::TIMEOUT
            );
        } catch (\Throwable) {
            return $who . ' could not be reached.';
        }

        $status = $answer->getStatusCode();

        if ($status >= 200 && $status < 300) {
            return '';
        }

        $said   = json_decode((string) $answer->getBody(), true);
        $reason = $said['error']['message'] ?? $said['error_code'] ?? '';
        // Meta repeats the token in some of its errors.
        $reason = \is_string($reason) ? str_replace($token, '…', $reason) : '';

        return trim($who . ' answered HTTP ' . $status . '. ' . ($reason === '' ? '' : Text::line($reason)));
    }
}
