<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Testing;

use ArabyBot\LaravelWhatsApp\PhoneNumber;
use Closure;
use Illuminate\Support\Collection;
use LogicException;
use PHPUnit\Framework\Assert;

/** Keeps every message instead of sending it. `WhatsApp::fake()` answers one. */
final class WhatsAppFake
{
    /** @var list<array<string, mixed>> */
    private array $messages = [];

    /** @var array{int, array<string, mixed>}|null */
    private ?array $refusal = null;

    /**
     * What was sent, as the send API received it: `to`, `template` or `text`, `variables`, `language`, …
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function messages(): Collection
    {
        return new Collection($this->messages);
    }

    /** From here on every message is refused with this code, such as TEMPLATE_NOT_APPROVED or OPTED_OUT. */
    public function refuse(string $code, int $status = 409): self
    {
        $this->refusal = [$status, ['success' => false, 'error_code' => $code, 'message_en' => "Refused by the fake: $code"]];

        return $this;
    }

    /**
     * @param (Closure(array<string, mixed>): bool)|null $check a closer look at the message
     */
    public function assertSent(string $template, ?Closure $check = null): void
    {
        Assert::assertTrue(
            $this->sent($template, $check)->isNotEmpty(),
            "The template \"$template\" was not sent" . ($check === null ? '.' : ' with these values.') . $this->summary(),
        );
    }

    /**
     * @param string $phone with its country code, in any spelling
     */
    public function assertSentTo(string $phone, string $template): void
    {
        $digits = PhoneNumber::read($phone)?->digits() ?? (string) preg_replace('/\D+/', '', $phone);
        Assert::assertTrue(
            $this->sent($template, static fn (array $message): bool => $message['to'] === $digits)->isNotEmpty(),
            "The template \"$template\" was not sent to $digits." . $this->summary(),
        );
    }

    /**
     * @param (Closure(array<string, mixed>): bool)|null $check
     */
    public function assertNotSent(string $template, ?Closure $check = null): void
    {
        Assert::assertTrue($this->sent($template, $check)->isEmpty(), "The template \"$template\" was sent." . $this->summary());
    }

    public function assertSentCount(int $count): void
    {
        Assert::assertCount($count, $this->messages, 'The number of messages is another one.' . $this->summary());
    }

    public function assertNothingSent(): void
    {
        $this->assertSentCount(0);
    }

    /**
     * Stands in for the SDK's HTTP client.
     *
     * @internal
     *
     * @param array<string, string> $headers
     *
     * @return array{status: int, headers: array<string, string>, body: string}
     */
    public function __invoke(string $method, string $url, array $headers, ?string $body, int $timeout): array
    {
        $path = (string) parse_url($url, PHP_URL_PATH);
        if ($method !== 'POST' || ! str_starts_with($path, '/api/v1/messages/')) {
            throw new LogicException("WhatsApp::fake() stands in for sending messages only, not for $method $path.");
        }
        [$status, $answer] = $this->refusal ?? [200, ['success' => true, 'id' => count($this->messages) + 1, 'status' => 'accepted']];
        if ($this->refusal === null) {
            /** @var array<string, mixed> $message */
            $message = (array) json_decode((string) $body, true);
            $this->messages[] = $message;
        }

        return ['status' => $status, 'headers' => [], 'body' => json_encode($answer, JSON_THROW_ON_ERROR)];
    }

    /**
     * @param (Closure(array<string, mixed>): bool)|null $check
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function sent(string $template, ?Closure $check): Collection
    {
        return $this->messages()->filter(
            static fn (array $message): bool => ($message['template'] ?? null) === $template && ($check === null || $check($message)),
        );
    }

    private function summary(): string
    {
        return $this->messages === [] ? ' Nothing was sent.' : ' Sent: ' . $this->messages()
            ->map(static fn (array $message): string => json_encode($message, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR))->implode(', ');
    }
}
