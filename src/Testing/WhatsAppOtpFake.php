<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Testing;

use LogicException;
use PHPUnit\Framework\Assert;

/** Answers as the codes API does: five tries for a code, each code good once. `WhatsAppOtp::fake()` answers one. */
final class WhatsAppOtpFake
{
    /** @var array<string, array{phone: string, tries: int, state: string}> */
    private array $codes = [];

    /** @var array{int, array<string, mixed>}|null */
    private ?array $refusal = null;

    public function __construct(private readonly string $code)
    {
    }

    /** From here on no code is sent, for this reason: cooldown, wa_send_failed, insufficient_balance, … */
    public function refuse(string $code, int $status = 429, ?int $retryAfter = null): self
    {
        $this->refusal = [$status, array_filter(['success' => false, 'error_code' => $code, 'message' => $code, 'retry_after' => $retryAfter], static fn (mixed $v): bool => $v !== null)];

        return $this;
    }

    /** The codes sent until now are too old. */
    public function expire(): self
    {
        foreach ($this->codes as &$code) {
            $code['state'] = 'expired';
        }

        return $this;
    }

    /** @param string $phone in the international form, +201001234567 */
    public function assertSentTo(string $phone, ?int $times = null): void
    {
        $sent = count(array_filter($this->codes, static fn (array $code): bool => $code['phone'] === $phone));
        $times === null
            ? Assert::assertGreaterThan(0, $sent, "No code was sent to $phone.")
            : Assert::assertSame($times, $sent, "The number of codes sent to $phone is another one.");
    }

    public function assertNothingSent(): void
    {
        Assert::assertCount(0, $this->codes, 'Codes were sent.');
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
        $sent = (array) json_decode((string) $body, true);
        $text = static fn (string $name): string => is_scalar($sent[$name] ?? null) ? (string) $sent[$name] : '';
        [$status, $answer] = match (true) {
            str_ends_with($path, '/send') => $this->send($text('phone')),
            str_ends_with($path, '/resend') => isset($this->codes[$text('request_id')]) ? $this->send($this->codes[$text('request_id')]['phone']) : self::no(404, 'not_found'),
            str_ends_with($path, '/verify') => $this->verify($text('request_id'), $text('code')),
            default => throw new LogicException("WhatsAppOtp::fake() stands in for codes only, not for $method $path."),
        };

        return ['status' => $status, 'headers' => [], 'body' => json_encode($answer, JSON_THROW_ON_ERROR)];
    }

    /** @return array{int, array<string, mixed>} */
    private function send(string $phone): array
    {
        if ($this->refusal !== null) {
            return $this->refusal;
        }
        $id = 'fake_' . (count($this->codes) + 1);
        $this->codes[$id] = ['phone' => $phone, 'tries' => 0, 'state' => 'pending'];

        return [200, ['success' => true, 'request_id' => $id, 'expires_in' => 300]];
    }

    /** @return array{int, array<string, mixed>} */
    private function verify(string $id, string $typed): array
    {
        if (! isset($this->codes[$id])) {
            return self::no(404, 'not_found');
        }
        $code = &$this->codes[$id];
        if ($code['state'] !== 'pending') {
            return self::no(410, $code['state']);
        }
        if ($code['tries'] >= 5) {
            return self::no(429, 'too_many_attempts');
        }
        if ($typed !== $this->code) {
            $code['tries']++;

            return self::no(401, 'invalid_code', ['attempts_remaining' => 5 - $code['tries']]);
        }
        $code['state'] = 'already_resolved';

        return [200, ['success' => true, 'request_id' => $id, 'phone' => $code['phone']]];
    }

    /**
     * @param array<string, mixed> $more
     *
     * @return array{int, array<string, mixed>}
     */
    private static function no(int $status, string $code, array $more = []): array
    {
        return [$status, ['success' => false, 'error_code' => $code, 'message' => $code] + $more];
    }
}
