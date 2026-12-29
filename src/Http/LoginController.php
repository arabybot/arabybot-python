<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Http;

use ArabyBot\LaravelWhatsApp\PhoneNumber;
use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;
use ArabyBot\LaravelWhatsAppOtp\Accounts;
use ArabyBot\LaravelWhatsAppOtp\OtpRefused;
use ArabyBot\LaravelWhatsAppOtp\SentCode;
use ArabyBot\LaravelWhatsAppOtp\WhatsAppOtp;
use Illuminate\Contracts\Auth\StatefulGuard;
use Illuminate\Contracts\View\Factory;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use LogicException;

/** The two pages of a login in the browser. */
final class LoginController
{
    private const KEY = 'whatsapp-otp';

    public function __construct(private readonly WhatsAppOtp $otp, private readonly Limits $limits, private readonly Factory $views)
    {
    }

    public function phone(Request $request): View
    {
        /** @var view-string $page */
        $page = 'whatsapp-otp::phone';

        return $this->views->make($page, ['name' => $this->name($request)]);
    }

    public function send(Request $request): RedirectResponse
    {
        /** @var array{phone: string} $data */
        $data = $request->validate(['phone' => ['required', 'string', new ArabPhone($this->country())]]);
        try {
            $this->limits->sending($request, $data['phone']);
            $this->remember($request, $this->otp->send($data['phone']));
        } catch (OtpRefused $e) {
            throw ValidationException::withMessages(['phone' => $e->getMessage()]);
        }

        return redirect()->route($this->name($request) . '.code');
    }

    public function code(Request $request): View|RedirectResponse
    {
        $sent = $this->pending($request);
        /** @var view-string $page */
        $page = 'whatsapp-otp::code';

        return $sent === null ? redirect()->route($this->name($request)) : $this->views->make($page, ['name' => $this->name($request), 'phone' => $sent->phone]);
    }

    public function resend(Request $request): RedirectResponse
    {
        $sent = $this->pending($request);
        if ($sent === null) {
            return redirect()->route($this->name($request));
        }
        try {
            $this->limits->sending($request, $sent->phone);
            $this->remember($request, $this->otp->resend($sent));
        } catch (OtpRefused $e) {
            throw ValidationException::withMessages(['code' => $e->getMessage()])->redirectTo(route($this->name($request) . '.code'));
        }

        return redirect()->route($this->name($request) . '.code')->with('whatsapp-otp.status', trans('whatsapp-otp::messages.sent_again'));
    }

    public function check(Request $request, Accounts $accounts): RedirectResponse
    {
        $sent = $this->pending($request);
        if ($sent === null) {
            return redirect()->route($this->name($request));
        }
        try {
            $this->limits->checking($request);
            $user = $accounts->of($this->otp->check($sent, $request->string('code')->toString()));
        } catch (OtpRefused $e) {
            throw ValidationException::withMessages(['code' => $e->getMessage()]);
        }
        $guard = Auth::guard();
        if (! $guard instanceof StatefulGuard) {
            throw new LogicException('Route::whatsappLogin() needs a guard with a session. For an app, use Route::whatsappLoginApi().');
        }
        $request->session()->forget(self::KEY);
        $guard->login($user, config('whatsapp-otp.remember') === true);
        $request->session()->regenerate();
        $home = config('whatsapp-otp.home');

        return redirect()->intended(is_string($home) ? $home : '/');
    }

    /** The name given to Route::whatsappLogin(), read back from the route that is running. */
    private function name(Request $request): string
    {
        $route = $request->route();
        $name = $route instanceof Route ? (string) $route->getName() : 'login';

        return (string) preg_replace('/\\.(send|code|check|resend)$/', '', $name);
    }

    private function country(): ?string
    {
        $country = config('whatsapp-otp.country');

        return is_string($country) && in_array(strtoupper($country), PhoneNumber::countries(), true) ? strtoupper($country) : null;
    }

    private function remember(Request $request, SentCode $sent): void
    {
        $request->session()->put(self::KEY, ['id' => $sent->id, 'phone' => $sent->phone]);
    }

    private function pending(Request $request): ?SentCode
    {
        $kept = $request->session()->get(self::KEY);

        return is_array($kept) && is_string($kept['id'] ?? null) && is_string($kept['phone'] ?? null)
            ? new SentCode($kept['id'], $kept['phone'], 0)
            : null;
    }
}
