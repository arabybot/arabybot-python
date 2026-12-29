<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Http;

use ArabyBot\LaravelWhatsApp\PhoneNumber;
use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;
use ArabyBot\LaravelWhatsAppOtp\Accounts;
use ArabyBot\LaravelWhatsAppOtp\OtpRefused;
use ArabyBot\LaravelWhatsAppOtp\WhatsAppOtp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use LogicException;

/** The same login for a mobile app: two calls, no session, and a Sanctum token at the end. */
final class ApiController
{
    public function __construct(private readonly WhatsAppOtp $otp, private readonly Limits $limits)
    {
    }

    public function send(Request $request): JsonResponse
    {
        $country = config('whatsapp-otp.country');
        $country = is_string($country) && in_array(strtoupper($country), PhoneNumber::countries(), true) ? strtoupper($country) : null;
        /** @var array{phone: string, language?: string|null} $data */
        $data = $request->validate([
            'phone' => ['required', 'string', new ArabPhone($country)],
            'language' => ['nullable', 'in:ar,en'],
        ]);
        $this->speak($data['language'] ?? null);
        try {
            $this->limits->sending($request, $data['phone']);
            $sent = $this->otp->send($data['phone']);
        } catch (OtpRefused $e) {
            return $this->refused($e, 'phone');
        }

        return new JsonResponse(['request_id' => $sent->id, 'phone' => $sent->phone, 'expires_in' => $sent->expiresIn]);
    }

    public function check(Request $request, Accounts $accounts): JsonResponse
    {
        /** @var array{request_id: string, code: string, device?: string|null, language?: string|null} $data */
        $data = $request->validate([
            'request_id' => ['required', 'string', 'max:100'],
            'code' => ['required', 'string', 'max:20'],
            'device' => ['nullable', 'string', 'max:255'],
            'language' => ['nullable', 'in:ar,en'],
        ]);
        $this->speak($data['language'] ?? null);
        try {
            $this->limits->checking($request);
            $user = $accounts->of($this->otp->check($data['request_id'], $data['code']));
        } catch (OtpRefused $e) {
            return $this->refused($e, 'code');
        }
        if (! method_exists($user, 'createToken')) {
            throw new LogicException('Route::whatsappLoginApi() answers a Sanctum token: add the trait Laravel\Sanctum\HasApiTokens to ' . $user::class . '.');
        }
        $token = $user->createToken($data['device'] ?? 'app');
        $text = is_object($token) && isset($token->plainTextToken) && is_string($token->plainTextToken) ? $token->plainTextToken : '';

        return new JsonResponse(['token' => $text, 'user' => $user]);
    }

    /** The sentences of a refusal are in the language of the app and not of the server. */
    private function speak(?string $language): void
    {
        if ($language !== null) {
            app()->setLocale($language);
        }
    }

    /** The shape of Laravel's own validation errors, with the reason for the app's code. */
    private function refused(OtpRefused $e, string $field): JsonResponse
    {
        return new JsonResponse([
            'message' => $e->getMessage(),
            'reason' => $e->reason,
            'retry_after' => $e->retryAfter,
            'attempts_remaining' => $e->attemptsRemaining,
            'errors' => [$field => [$e->getMessage()]],
        ], $e->reason === 'wait' ? 429 : 422);
    }
}
