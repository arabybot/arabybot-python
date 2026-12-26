# WhatsApp for Laravel

- A **notification channel** for the templates Meta approved for your number.
- A **validation rule** for the phone numbers of the 22 Arab countries, which puts `+201001234567` into the validated data
  whatever the person typed: `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧` or `0020 100 1234567`.
- A **route for signed webhooks**, each of which becomes an event of your application, once.
- A **fake**, so that your tests send nothing and can say what would have been sent.

Laravel 12 or 13, PHP 8.2 or newer. The rule works on its own. Sending needs an account with ArabyBot, which connects your
number to Meta's WhatsApp Business Platform: a paid service with a trial, and Meta charges for template messages.

```bash
composer require arabybot/laravel-whatsapp
```

It is built on [`arabybot/arabybot-php`](https://packagist.org/packages/arabybot/arabybot-php), which comes with it and has
the other calls: one-time codes, the status of a message, orders of a store. For a number connected to Meta directly, with
your own token, `netflie/laravel-notification-whatsapp` is the package to look at.

```dotenv
# The send key from "Developer tools" in ArabyBot
ARABYBOT_SEND_KEY=abk_…
# The country of numbers that your database keeps without a calling code
ARABYBOT_COUNTRY=EG
```

## Notifications

```php
use ArabyBot\Laravel\Notifications\ArabyBotMessage;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class OrderShipped extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(private Order $order)
    {
    }

    public function via(object $notifiable): array
    {
        return ['whatsapp'];
    }

    public function toWhatsApp(object $notifiable): ArabyBotMessage
    {
        return ArabyBotMessage::template('order_shipped')
            ->language('ar')
            ->variables([$notifiable->name, $this->order->number]);
    }
}
```

The person's number comes from the model:

```php
public function routeNotificationForWhatsApp(): ?string
{
    return $this->phone;
}
```

```php
$user->notify(new OrderShipped($order));

// or to a number without a model
Notification::route('whatsapp', '+966501234567')->notify(new OrderShipped($order));
```

- When a queue runs the same notification again, the message carries the same reference, and the API does not send it
  twice.
- What is refused throws `ArabyBot\ArabyBotException`, with `getErrorCode()` such as `TEMPLATE_NOT_APPROVED`, so the job
  counts as failed.
- `toWhatsApp()` may answer `null` for "nothing to send", or `ArabyBotMessage::text('…')`, which WhatsApp delivers within 24
  hours of the person's last message.
- A template with a picture, a file or a button takes `->header('https://…')` and `->buttons(['1042'])`.

Where the key is made, and what each refusal means: [the WhatsApp API in PHP and Laravel](https://arabybot.com/guides/whatsapp-api-php?lang=en).

## Arab phone numbers

```php
use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;

$data = $request->validate([
    'country' => ['required', 'string'],
    'phone' => ['required', new ArabPhone('EG')],         // numbers without a calling code are Egyptian
    'whatsapp' => ['nullable', new ArabPhone('country')], // or of the country chosen in the form
]);

$data['phone']; // +201001234567
```

| Typed, with `new ArabPhone('EG')` | In the validated data, or the error |
| --- | --- |
| `0100 123 4567` | `+201001234567` |
| `٠١٠٠١٢٣٤٥٦٧` | `+201001234567` |
| `+20 (0)100 123 4567` | `+201001234567` |
| `0020 100 1234567` | `+201001234567` |
| `+966 50 123 4567` | `+966501234567` |
| `02 2391 2345` | The phone must be a mobile number. |
| `0100 123 456` | The phone is not a phone number of Egypt. Type it like 01001234567, or with its country code. |

Only mobile numbers pass, unless you write `mobile: false`. With `rewrite: false` the data keeps what was typed. The
sentences are in English and Arabic; `php artisan vendor:publish --tag=laravel-whatsapp-lang` copies them for you.

Outside a form:

```php
use ArabyBot\LaravelWhatsApp\PhoneNumber;

$number = PhoneNumber::read('050 123 4567', 'SA'); // null when it is not a number of an Arab country
$number->e164;     // +966501234567
$number->country;  // SA
$number->isMobile; // true
```

The numbering plans come from Google's libphonenumber, and a test compares 6,600 numbers with that library. A number that
fits its plan may still be out of service or without WhatsApp.

## Webhooks

```php
// routes/web.php or routes/api.php
Route::arabybotWebhook('/hooks/orders');
```

```php
// app/Providers/AppServiceProvider.php, in boot()
use ArabyBot\LaravelWhatsApp\WebhookReceived;

Event::listen(function (WebhookReceived $webhook) {
    if ($webhook->name === 'order.created') {
        ImportOrder::dispatch($webhook->data['order']);
    }
});
```

`ARABYBOT_WEBHOOK_SECRET` holds the secret. A request without the right signature, or older than five minutes, gets a 400
and never reaches your code. The route has no session and needs no exception from the CSRF check. A webhook is repeated
until it is answered; the same delivery becomes one event, unless your listener failed.

`Route::arabybotWebhook('/hooks/codes', 'codes')` receives verified one-time codes, signed with `ARABYBOT_OTP_SECRET`.

## In your tests

```php
use ArabyBot\LaravelWhatsApp\Facades\WhatsApp;

public function test_the_customer_hears_about_the_order(): void
{
    $whatsapp = WhatsApp::fake();

    $this->post('/orders/1042/ship');

    $whatsapp->assertSentTo('+20 100 123 4567', 'order_shipped');
    $whatsapp->assertSent('order_shipped', fn (array $message) => $message['variables'][1] === '1042');
    $whatsapp->assertSentCount(1);
}
```

There are also `assertNotSent()`, `assertNothingSent()`, `messages()`, and `refuse('OPTED_OUT')` to see what your
application does when a message is refused. A failed assertion prints what was sent.

`Notification::fake()` from Laravel stops before the message is written. This fake stops one step later, so your
`toWhatsApp()` runs and its template and values can be checked.

## Licence

MIT; the numbering plans are under the Apache License 2.0, see [NOTICE](NOTICE). Made by
[ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. WhatsApp is a trademark of Meta.
