<?php

namespace App\Http\Controllers;

use App\Models\User;
use ArabyBot\ArabyBotException;
use ArabyBot\Laravel\Facades\ArabyBot;
use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class WhatsAppLoginController extends Controller
{
    public function send(Request $request)
    {
        // "0100 123 4567" and "٠١٠٠١٢٣٤٥٦٧" both become +201001234567.
        $phone = $request->validate(['phone' => ['required', new ArabPhone('EG')]])['phone'];

        try {
            $sent = ArabyBot::otp()->send(['phone' => $phone, 'lang' => app()->getLocale()]);
        } catch (ArabyBotException $e) {
            report($e);
            throw ValidationException::withMessages(['phone' => __('The code was not sent. Try again in a minute.')]);
        }

        $request->session()->put('whatsapp_login', ['phone' => $phone, 'request' => $sent['request_id']]);

        return to_route('whatsapp.code');
    }

    public function check(Request $request)
    {
        // Arabic keyboards type ٤٨٢٩١٣.
        $typed = (string) $request->input('code');
        $code = preg_replace_callback('/\p{Nd}/u', fn ($digit) => mb_ord($digit[0]) & 15, $typed);
        $login = $request->session()->get('whatsapp_login');
        abort_unless($login, 419);

        try {
            ArabyBot::otp()->verify($login['request'], $code);
        } catch (ArabyBotException) {
            throw ValidationException::withMessages(['code' => __('This code is wrong or has expired.')]);
        }

        $request->session()->forget('whatsapp_login');
        Auth::login(User::firstOrCreate(['phone' => $login['phone']], ['name' => $login['phone']]), remember: true);
        $request->session()->regenerate();

        return redirect()->intended('/');
    }
}
