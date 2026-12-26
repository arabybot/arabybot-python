<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Http;

use ArabyBot\ArabyBotException;
use ArabyBot\Webhook;
use Closure;
use Illuminate\Contracts\Config\Repository;
use Illuminate\Http\Request;
use LogicException;
use Symfony\Component\HttpFoundation\Response;

/** Lets a request through only when its signature is right and, for a store, not older than five minutes. */
final readonly class VerifyWebhook
{
    public function __construct(private Repository $config)
    {
    }

    /**
     * @param Closure(Request): Response $next
     * @param string $source `store` or `codes`
     * @param string $setting the name of the setting that holds the secret
     */
    public function handle(Request $request, Closure $next, string $source = 'store', string $setting = 'arabybot.webhook_secret'): Response
    {
        $secret = $this->config->get($setting);
        if (! is_string($secret) || $secret === '') {
            throw new LogicException("The setting $setting is empty, so no webhook can be verified.");
        }
        $signature = (string) $request->headers->get('X-ArabyBot-Signature');
        $timestamp = (string) $request->headers->get('X-ArabyBot-Timestamp');
        try {
            match ($source) {
                'store' => Webhook::verifyStore($request->getContent(), $secret, [], $signature, $timestamp),
                'codes' => Webhook::verifyOtp($request->getContent(), $secret, [], $signature),
                default => throw new LogicException("A webhook's source is \"store\" or \"codes\", not \"$source\"."),
            };
        } catch (ArabyBotException) {
            abort(400, 'The signature is missing, wrong or too old.');
        }

        return $next($request);
    }
}
