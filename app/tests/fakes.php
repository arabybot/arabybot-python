<?php

/** Stand-ins for the network, for Shopify and for the mail server, used by the tests and by the trial of the pages. */

declare(strict_types=1);

use ArabyHost\DomainWatch as W;

spl_autoload_register(static function (string $class): void {
    require __DIR__.'/../src/'.substr($class, strlen('ArabyHost\\DomainWatch\\')).'.php';
});

final class FakeNet extends W\Net
{
    public array $dns = [];
    public array $web = [];
    public array $front = [];
    public array $cert = [];
    public array $asked = [];

    public function dns(string $name, int $type): ?array
    {
        $this->asked[] = $name;
        $found = $this->dns[$name.' '.$type] ?? [];

        return $found === false ? null : $found;
    }

    public function get(string $url): array
    {
        return $this->web[$url] ?? [404, '{}'];
    }

    public function front(string $host, string $address): array
    {
        return ($this->front[$host] ?? []) + ['shopify' => false, 'to' => null, 'opens' => false];
    }

    public function certificate(string $host, string $address): array
    {
        return $this->cert[$host] ?? ['trusted' => true, 'late' => false, 'cert' => ['validTo_time_t' => time() + 60 * 86400, 'issuer' => ['O' => "Let's Encrypt"], 'extensions' => ['subjectAltName' => 'DNS:'.$host]]];
    }
}

final class FakeShopify extends W\Shopify
{
    public ?array $user = null;
    public int $asked = 0;

    protected function ask(string $url, array $fields): ?array
    {
        $this->asked++;

        return $this->user === null ? null : ['access_token' => 'x', 'associated_user' => $this->user];
    }
}

final class FakeLetters extends W\Letters
{
    public array $sent = [];
    public bool $refuse = false;

    protected function hand(string $to, string $subject, string $plain, string $html, ?string $stop): void
    {
        if ($this->refuse) {
            throw new RuntimeException('refused');
        }
        $this->sent[] = compact('to', 'subject', 'plain', 'html', 'stop');
    }
}
