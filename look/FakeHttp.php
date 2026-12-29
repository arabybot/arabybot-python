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

    public function __construct(string $dir)
    {
        $this->fake = new MockHttpClient(static function ($method, $url, $options) use ($dir) {
            file_put_contents($dir.'/var/sent.log', "$method $url ".($options['body'] ?? '')."\n", FILE_APPEND);

            return new MockResponse('{"messages":[{"id":"wamid.x"}]}');
        });
    }

    public function request(string $method, string $url, array $options = []): ResponseInterface { return $this->fake->request($method, $url, $options); }
    public function stream(ResponseInterface|iterable $responses, ?float $timeout = null): ResponseStreamInterface { return $this->fake->stream($responses, $timeout); }
    public function withOptions(array $options): static { $c = clone $this; $c->fake = $this->fake->withOptions($options); return $c; }
}
