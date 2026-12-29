# Phone login for Laravel with a code on WhatsApp

One line in `routes/web.php` gives your application a login by phone number. The person types a number, gets a six-digit code
on WhatsApp, and is signed in. There is no password, and no SMS provider.

```php
Route::whatsappLogin();
```

| The number | The code | In Arabic |
| --- | --- | --- |
| ![A page with one field for the WhatsApp number](docs/en-phone.png) | ![A page with a field for the code](docs/en-code.png) | ![The page of the code in Arabic, from right to left](docs/ar-code.png) |

- **Pages in English and Arabic**, light and dark, without JavaScript. Or two JSON calls for a Flutter or other mobile app.
- **Numbers as people type them**: `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧` and `+20 100 123 4567` are one account.
- **Limits before a code costs money**: by number, by visitor, and by country.
- **A fake for tests**, which sends nothing.

Laravel 12 or 13, PHP 8.2 or newer. It reads the numbers of the 22 Arab countries.

## Install

```bash
composer require arabybot/laravel-whatsapp-otp
php artisan vendor:publish --tag=whatsapp-otp-migrations
php artisan migrate
```

The migration adds `users.phone` and lets `email` and `password` be empty. Then the route, in `routes/web.php`:

```php
Route::whatsappLogin();                          // /login
Route::whatsappLogin('/shop/enter', 'shop.enter'); // or another address and another route name
```

And the two keys, in `.env`:

```dotenv
ARABYBOT_OTP_PUBLIC_KEY=ab_otp_…
ARABYBOT_OTP_SECRET=sk_otp_…
# The country of numbers typed without a calling code
ARABYBOT_COUNTRY=EG
```

The codes are sent by [ArabyBot](https://arabybot.com/?lang=en), a paid service: open an account, then **OTP** in the
dashboard. They leave from a shared WhatsApp number, so you need no Meta account, no number of your own and no template. You
top up a balance, a code costs $0.03 in most Arab countries, there is no monthly fee, and a code that does not arrive is
refunded. The shared number does not send to Bahrain, Djibouti and the Comoros. What others charge:
[Egypt](https://arabybot.com/guides/otp-providers-egypt?lang=en),
[Saudi Arabia](https://arabybot.com/guides/otp-providers-saudi?lang=en),
[Kuwait](https://arabybot.com/guides/otp-providers-kuwait?lang=en).

Without keys you can already try the pages: `WhatsAppOtp::fake()` in a service provider makes every number accept `123456`.

## A mobile app

```php
// routes/api.php, after `php artisan install:api` and the trait HasApiTokens in your User
Route::whatsappLoginApi();
```

| Call | Send | Answer |
| --- | --- | --- |
| `POST /api/login/send` | `phone`, `language` (`ar` or `en`) | `request_id`, `phone`, `expires_in` |
| `POST /api/login/check` | `request_id`, `code`, `device`, `language` | `token`, `user` |

A refusal has the shape of Laravel's validation errors, and a `reason`: `wrong` with `attempts_remaining`, `expired`, `too_many`,
`country`, `not_sent`, or `wait` with `retry_after`. A Flutter screen for the other end is in
[WhatsApp OTP in Flutter](https://arabybot.com/integrations/flutter?lang=en).

## Settings

`php artisan vendor:publish --tag=whatsapp-otp-config` copies `config/whatsapp-otp.php`:

| Setting | Default | |
| --- | --- | --- |
| `countries` | `[]` | The countries you send codes to, such as `['EG', 'SA']`. A short list is the best protection against people who make a site send codes abroad at its cost. |
| `register` | `true` | Whether a new number gets an account |
| `limits.phone` | `[3, 10]` | Three codes to a number in ten minutes |
| `limits.visitor` | `[10, 60]` | Ten codes by a visitor in an hour |
| `tries` | `[20, 10]` | Twenty tries by a visitor in ten minutes, besides five for each code |
| `home` | `/` | Where a person goes after the login |

The tags `whatsapp-otp-views` and `whatsapp-otp-lang` copy the pages and the sentences.

A new account gets the number as its name. To make it your own way:

```php
use ArabyBot\LaravelWhatsAppOtp\Accounts;

Accounts::using(fn (string $phone) => Customer::firstOrCreate(['phone' => $phone], ['role' => 'buyer']));
```

Laravel's own events are fired: `Registered` for a new account, `Login` for each login.

## A code on a page of your own

To confirm a number at checkout, or before a change of password:

```php
use ArabyBot\LaravelWhatsAppOtp\Facades\WhatsAppOtp;
use ArabyBot\LaravelWhatsAppOtp\OtpRefused;

$sent = WhatsAppOtp::send('0100 123 4567');
$request->session()->put('checkout_code', $sent->id);

// on the next page
try {
    $phone = WhatsAppOtp::check($request->session()->pull('checkout_code'), $request->input('code')); // +201001234567
} catch (OtpRefused $e) {
    return back()->withErrors(['code' => $e->getMessage()]); // a sentence in the person's language
}
```

`check()` answers the number that received the code. Use that one, and never a number that the browser sends together with
the code: otherwise anybody could ask for a code to their own phone and sign in as somebody else.

When the fault is yours, such as an empty balance or a wrong key, the person reads that the code was not sent, and the
exception goes to your log.

## In your tests

```php
public function test_a_customer_signs_in(): void
{
    $otp = WhatsAppOtp::fake();

    $this->post('/login', ['phone' => '01001234567'])->assertRedirect('/login/code');
    $otp->assertSentTo('+201001234567');
    $this->post('/login/code', ['code' => '123456']);

    $this->assertAuthenticated();
}
```

There are also `refuse('cooldown', retryAfter: 42)`, `expire()` and `assertNothingSent()`.

## بالعربية

حزمة لارافيل لتسجيل الدخول برقم الهاتف: يكتب المستخدم رقمه، فيصله رمز على واتساب، ويدخل. تعطيك الصفحتين جاهزتين بالعربية والإنجليزية بسطر واحد، وواجهة JSON لتطبيقات الموبايل، وحدودًا تمنع استهلاك رصيدك. تُرسل الرموز من رقم [عربي بوت](https://arabybot.com) المشترك بلا حساب ميتا وبلا اشتراك شهري. الشرح خطوة بخطوة: [رمز تحقق واتساب في Laravel](https://arabybot.com/integrations/laravel)، والأسعار مقارنةً بغيرنا: [أسعار خدمة OTP في مصر](https://arabybot.com/guides/otp-providers-egypt).

## Licence

MIT. WhatsApp is a trademark of Meta.
