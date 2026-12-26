# WhatsApp for Yii 2

Four things a Yii application needs when it writes to people on WhatsApp:

- a component that sends the **templates** Meta approved for your number,
- **one-time codes**: send one, check what the person typed,
- a **log target** that reports errors on WhatsApp and does not flood you when everything fails at once,
- a **filter** that lets a webhook into your controller only when its signature is right.

It needs PHP 8.2, Yii 2.0.45 or newer, and an account with ArabyBot, which connects your number to Meta's WhatsApp
Business Platform. ArabyBot is a paid service with a trial, and Meta charges for template messages.

```bash
composer require arabybot/yii2-whatsapp
```

```php
// config/web.php and config/console.php
'components' => [
    'whatsapp' => [
        'class' => \ArabyBot\Yii2\WhatsApp::class,
        'sendKey' => getenv('ARABYBOT_SEND_KEY'),             // templates and texts: abk_…
        'codePublicKey' => getenv('ARABYBOT_OTP_PUBLIC_KEY'), // one-time codes: ab_otp_…
        'codeSecret' => getenv('ARABYBOT_OTP_SECRET'),        // and sk_otp_…
        'language' => 'en',                                   // of the templates that name none
    ],
],
```

Set only the keys you use. Where each key is made, and the same calls without a package:
[the WhatsApp API in PHP](https://arabybot.com/guides/whatsapp-api-php?lang=en).

## Send a template

```php
$sent = Yii::$app->whatsapp->sendTemplate('966501234567', 'order_shipped', [$order->customer, $order->number], [
    'reference' => "order-$order->id-shipped",
]);
// $sent['id'], $sent['status']
```

The number is written with its country code. The same `reference` is never sent twice, so give one to everything that may
run again, such as a job in a queue. The other options are `language`, `header`, `buttons` and `from`.

`sendText($to, $text)` sends a text, which WhatsApp delivers only within 24 hours of the person's last message.
`status($id)` answers `accepted`, `queued`, `sent`, `delivered`, `read` or `failed`.

What was refused throws `ArabyBot\ArabyBotException`, with `getErrorCode()` such as `TEMPLATE_NOT_APPROVED`.

## One-time codes

```php
public function actionSendCode(): Response
{
    $phone = $this->request->post('phone');
    Yii::$app->session->set('login', ['phone' => $phone, 'code' => Yii::$app->whatsapp->sendCode($phone)]);

    return $this->redirect(['check-code']);
}

public function actionCheckCode(): Response|string
{
    $login = Yii::$app->session->get('login');
    if ($login && Yii::$app->whatsapp->checkCode($login['code'], $this->request->post('code', ''), $refusal)) {
        Yii::$app->session->remove('login');
        // $login['phone'] belongs to this person
    }

    return $this->render('check-code', ['refusal' => $refusal ?? null]);
}
```

Keep the id and the number in the session. In a hidden field, a person could prove one number and claim another.

`checkCode()` answers true once for each code. Otherwise `$refusal` says why: `invalid_code`, `expired`,
`already_resolved`, `too_many_attempts` or `not_found`. A wrong key or an unreachable API is an exception, never "wrong
code". Digits from an Arabic or Persian keyboard are understood.

## Errors on WhatsApp

```php
'log' => [
    'targets' => [
        ['class' => \yii\log\FileTarget::class, 'levels' => ['error', 'warning']],
        [
            'class' => \ArabyBot\Yii2\LogTarget::class,
            'to' => ['966501234567'],
            'template' => 'server_error',
        ],
    ],
],
```

A template to submit to Meta, in the category *utility*:

```
Error in {{1}}: {{2}}
Other errors since the last message: {{3}}
This message was sent by the application's log.
```

An error storm does not become a storm of messages:

- the same error is reported once an hour, whatever numbers are in its text (`Order 17 …`, `Order 18 …`),
- three different errors an hour are reported (`limit`, `period`), and the rest is counted in the next message,
- all PHP processes of a server share that count, in one locked file in `@runtime`. When the file cannot be written,
  nothing is sent.

In the tests, twelve processes log 240 errors at the same moment: one message leaves when the errors are the same, three
when all differ. With several web servers, each one counts for itself.

Pages that were not found (`yii\web\HttpException:4*`) are left out. Only the application's name and the first line of the
error are sent, 200 characters at most, and no request data. An error text can hold a customer's details, though: a failed
SQL statement often does. To decide what leaves your server, write the template's values yourself:

```php
'variables' => fn (string $error, int $more, array $message): array => [$message[2], (string) $more],
```

Keep a file target next to this one: a message that was refused is written there with the reason.

## Webhooks

```php
class HooksController extends \yii\web\Controller
{
    public function behaviors(): array
    {
        return [
            'signed' => [
                'class' => \ArabyBot\Yii2\WebhookFilter::class,
                'only' => ['orders'],
                'secret' => getenv('ARABYBOT_WEBHOOK_SECRET'),
            ],
        ];
    }

    public function actionOrders(): string
    {
        $event = $this->request->post(); // ['event' => 'order.created', 'order' => […]]

        return 'ok';
    }
}
```

The action runs only when the signature is right and not older than five minutes. Everything else gets a 400. The CSRF
check is switched off for the signed request alone, so the other actions of the controller keep theirs. A webhook is
repeated until you answer with a 2xx, with the same `X-ArabyBot-Delivery` header each time.

For the webhook of verified codes, add `'source' => \ArabyBot\Yii2\WebhookFilter::CODES`.

## In your own tests

Give the component a function in place of the network:

```php
Yii::$app->whatsapp->clientOptions['http'] = function (string $method, string $url, array $headers, ?string $body): array {
    return ['status' => 200, 'headers' => [], 'body' => '{"success":true,"id":1,"status":"accepted"}'];
};
```

## Licence

MIT. Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. WhatsApp is a trademark
of Meta, and Yii belongs to its own project.
