<?php

declare(strict_types=1);

namespace ArabyBot\Yii2;

use ArabyBot\ArabyBot;
use ArabyBot\ArabyBotException;
use Yii;
use yii\base\Component;

/**
 * The application component: `Yii::$app->whatsapp`.
 *
 * ```php
 * 'components' => [
 *     'whatsapp' => [
 *         'class' => \ArabyBot\Yii2\WhatsApp::class,
 *         'sendKey' => getenv('ARABYBOT_SEND_KEY'),
 *     ],
 * ],
 * ```
 */
class WhatsApp extends Component
{
    /** The answers of {@see checkCode()} that are about what the person typed, not about your setup. */
    public const CODE_REFUSALS = ['invalid_code', 'expired', 'already_resolved', 'too_many_attempts', 'not_found'];

    /** Sends templates and texts (`abk_…`). */
    public ?string $sendKey = null;

    /** The public key of an app for one-time codes (`ab_otp_…`). */
    public ?string $codePublicKey = null;

    /** The secret of the same app (`sk_otp_…`). When it is given, every request about a code is signed. */
    public ?string $codeSecret = null;

    /** The number to send from, when the account has more than one. */
    public ?string $from = null;

    /** The language of the templates, such as `ar` or `en`, when a message does not name one. */
    public ?string $language = null;

    /**
     * Options of the SDK's client: `timeout` in milliseconds, `max_retries`, `max_retry_wait` in seconds, `http`.
     *
     * @var array<string, mixed>
     */
    public array $clientOptions = [];

    private ?ArabyBot $client = null;

    /**
     * Sends a template that Meta approved.
     *
     * @param string $to the number with its country code, such as 966501234567
     * @param array<int|string, string|int|float> $variables the values of {{1}}, {{2}}, … in order, or by name
     * @param array<string, mixed> $options `language`, `header`, `buttons`, `from`, and `reference`: your own id for the
     * message, up to 100 characters. The same reference is never sent twice, so give one to everything that may run again.
     *
     * @return array<string, mixed> `id`, `status`, and `duplicate` when the reference was sent before
     *
     * @throws ArabyBotException when the message was refused or nobody answered
     */
    public function sendTemplate(string $to, string $template, array $variables = [], array $options = []): array
    {
        /** @var array{to: string, template: string} $message */
        $message = array_filter(
            ['to' => $to, 'template' => $template, 'variables' => $variables] + $options + ['language' => $this->language, 'from' => $this->from],
            static fn (mixed $value): bool => $value !== null && $value !== [] && $value !== '',
        );

        return $this->getClient()->whatsapp->sendTemplate($message);
    }

    /**
     * Sends a text. WhatsApp only delivers it within 24 hours of the person's last message to you.
     *
     * @param array<string, mixed> $options `from` and `reference`, as in {@see sendTemplate()}
     *
     * @return array<string, mixed> `id` and `status`
     *
     * @throws ArabyBotException
     */
    public function sendText(string $to, string $text, array $options = []): array
    {
        /** @var array{to: string, text: string} $message */
        $message = array_filter(
            ['to' => $to, 'text' => $text] + $options + ['from' => $this->from],
            static fn (mixed $value): bool => $value !== null && $value !== '',
        );

        return $this->getClient()->whatsapp->sendText($message);
    }

    /**
     * Where a message is: accepted, queued, sent, delivered, read or failed.
     *
     * @throws ArabyBotException
     */
    public function status(int|string $id): string
    {
        $status = $this->getClient()->whatsapp->message($id)['status'] ?? null;

        return is_string($status) ? $status : 'unknown';
    }

    /**
     * Sends a one-time code, and answers the id you check it with. Keep that id and the number in the session, not in
     * the form: a page can be changed by the person who sees it.
     *
     * @param array<string, mixed> $options `lang`, `length`, `expiry_seconds`, `metadata`
     *
     * @throws ArabyBotException for example `cooldown`, with getRetryAfter(), when the same number asks again too soon
     */
    public function sendCode(string $phone, array $options = []): string
    {
        /** @var array{phone: string} $request */
        $request = ['phone' => $phone] + $options;
        $id = $this->getClient()->otp->send($request)['request_id'] ?? null;
        if (!is_string($id) || $id === '') {
            throw new ArabyBotException('The answer has no request_id.', 'BAD_RESPONSE');
        }

        return $id;
    }

    /**
     * Whether this is the code that was sent. A code is right once: asked again, the answer is false.
     *
     * @param string|null $refusal why not, one of {@see CODE_REFUSALS}
     *
     * @throws ArabyBotException when the question itself failed, such as a wrong key or no answer
     *
     * @param-out string|null $refusal
     */
    public function checkCode(string $id, string $code, ?string &$refusal = null): bool
    {
        $refusal = null;
        $code = strtr(trim($code), array_combine(
            ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'],
            str_split('01234567890123456789'),
        ));
        if (preg_match('/^[0-9]+$/', $code) !== 1) {
            $refusal = 'invalid_code';

            return false;
        }
        try {
            $this->getClient()->otp->verify($id, $code);
        } catch (ArabyBotException $e) {
            if (!in_array($e->getErrorCode(), self::CODE_REFUSALS, true)) {
                throw $e;
            }
            $refusal = $e->getErrorCode();

            return false;
        }

        return true;
    }

    /** The SDK's client, for everything this component has no method for. */
    public function getClient(): ArabyBot
    {
        return $this->client ??= $this->createClient();
    }

    /**
     * A client of its own, with other options than the component's.
     *
     * @param array<string, mixed> $options as in {@see $clientOptions}
     */
    public function createClient(array $options = []): ArabyBot
    {
        // @phpstan-ignore argument.type (the options are the caller's, and the SDK checks them)
        return new ArabyBot($options + $this->clientOptions + [
            'send_key' => $this->sendKey,
            'otp_public_key' => $this->codePublicKey,
            'otp_secret' => $this->codeSecret,
            'app_info' => 'yii/' . Yii::getVersion(),
        ]);
    }
}
