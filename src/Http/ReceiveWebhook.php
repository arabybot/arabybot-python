<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Http;

use ArabyBot\LaravelWhatsApp\WebhookReceived;
use Illuminate\Contracts\Cache\Repository as Cache;
use Illuminate\Contracts\Events\Dispatcher;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Throwable;

/**
 * Turns a verified webhook into the event {@see WebhookReceived}, once for each delivery.
 *
 * A webhook is sent again, with the same delivery id, until it is answered with a 2xx.
 */
final readonly class ReceiveWebhook
{
    public function __construct(private Cache $cache, private Dispatcher $events)
    {
    }

    public function __invoke(Request $request): Response
    {
        /** @var array<string, mixed> $body */
        $body = (array) json_decode($request->getContent(), true);
        $delivery = (string) $request->headers->get('X-ArabyBot-Delivery');
        $key = 'arabybot-webhook:' . sha1($delivery);
        if ($delivery !== '' && ! $this->cache->add($key, true, now()->addDay())) {
            return new Response(status: 204);
        }
        try {
            $this->events->dispatch(new WebhookReceived(is_string($body['event'] ?? null) ? $body['event'] : '', $body, $delivery));
        } catch (Throwable $e) {
            // Your listener failed, so the next delivery of the same webhook has to reach it.
            $this->cache->forget($key);

            throw $e;
        }

        return new Response(status: 204);
    }
}
