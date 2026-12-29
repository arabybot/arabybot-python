<?php

namespace App;

use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;
use Symfony\Contracts\HttpClient\ResponseStreamInterface;

class FakeHttp implements HttpClientInterface
{
    private HttpClientInterface $fake;

    public function __construct()
    {
        $days = ['badssl.com' => 400, 'close-one.com' => 5, 'gone-one.com' => -2, 'arabyhost.com' => 330];
        $this->fake = new MockHttpClient(static function ($method, $url) use ($days) {
            if (str_contains($url, 'iana.org')) { return new MockResponse('{"services":[[["com"],["https://rdap.fake/"]]]}'); }
            $name = basename($url);

            return isset($days[$name])
                ? new MockResponse(json_encode(['objectClassName' => 'domain', 'events' => [['eventAction' => 'expiration', 'eventDate' => gmdate('c', time() + $days[$name] * 86400 + 7200)]]]))
                : new MockResponse('{}', ['http_code' => 404]);
        });
    }

    public function request(string $method, string $url, array $options = []): ResponseInterface { return $this->fake->request($method, $url, $options); }
    public function stream(ResponseInterface|iterable $responses, ?float $timeout = null): ResponseStreamInterface { return $this->fake->stream($responses, $timeout); }
    public function withOptions(array $options): static { $c = clone $this; $c->fake = $this->fake->withOptions($options); return $c; }
}
