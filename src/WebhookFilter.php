<?php

declare(strict_types=1);

namespace ArabyBot\Yii2;

use ArabyBot\ArabyBotException;
use ArabyBot\Webhook;
use Closure;
use Yii;
use yii\base\ActionFilter;
use yii\base\InvalidConfigException;
use yii\web\BadRequestHttpException;
use yii\web\Controller;
use yii\web\Request;

/**
 * Lets a request through only when ArabyBot signed it. The action then finds the event in `$this->request->post()`.
 *
 * ```php
 * public function behaviors(): array
 * {
 *     return [
 *         'signed' => [
 *             'class' => \ArabyBot\Yii2\WebhookFilter::class,
 *             'only' => ['orders'],
 *             'secret' => getenv('ARABYBOT_WEBHOOK_SECRET'),
 *         ],
 *     ];
 * }
 * ```
 *
 * The CSRF check is switched off for the signed request and stays on for every other one.
 */
class WebhookFilter extends ActionFilter
{
    /** Orders of a store: signed together with the time, so an old request cannot be sent again. */
    public const STORE = 'store';

    /** Verified one-time codes: signed with the secret of the app for codes. */
    public const CODES = 'codes';

    /** The webhook's secret, or a function that answers it. */
    public string|Closure|null $secret = null;

    /** What sends the webhook: {@see STORE} or {@see CODES}. */
    public string $source = self::STORE;

    /** How many seconds the time of a store's webhook may be off. */
    public int $tolerance = 300;

    /**
     * @throws BadRequestHttpException when the signature is missing, wrong or too old
     * @throws InvalidConfigException when there is no secret: nothing is ever let through unchecked
     */
    public function beforeAction($action): bool
    {
        $secret = $this->secret instanceof Closure ? ($this->secret)() : $this->secret;
        if (!is_string($secret) || $secret === '') {
            throw new InvalidConfigException(static::class . '::$secret is empty.');
        }
        if ($this->tolerance < 1) {
            throw new InvalidConfigException(static::class . '::$tolerance must be at least 1.');
        }
        $request = Yii::$app?->getRequest();
        if (!$request instanceof Request) {
            throw new InvalidConfigException(static::class . ' works on web requests only.');
        }
        $signature = self::header($request, 'X-ArabyBot-Signature');
        $timestamp = self::header($request, 'X-ArabyBot-Timestamp');
        try {
            $event = match ($this->source) {
                self::STORE => Webhook::verifyStore($request->getRawBody(), $secret, [], $signature, $timestamp, $this->tolerance),
                self::CODES => Webhook::verifyOtp($request->getRawBody(), $secret, [], $signature),
                default => throw new InvalidConfigException(static::class . "::\$source cannot be \"$this->source\"."),
            };
        } catch (ArabyBotException $e) {
            Yii::warning('A webhook was refused: ' . $e->getMessage(), __METHOD__);

            throw new BadRequestHttpException('The signature is missing, wrong or too old.', 0, $e);
        }
        $request->setBodyParams($event);
        if ($action->controller instanceof Controller) {
            $action->controller->enableCsrfValidation = false;
        }

        return true;
    }

    private static function header(Request $request, string $name): string
    {
        $value = $request->getHeaders()->get($name);

        return is_string($value) ? trim($value) : '';
    }
}
