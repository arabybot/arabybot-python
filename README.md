A login by phone number with the code on **WhatsApp** instead of SMS: one widget for the number, the code, and everything
that can go wrong in between. English and Arabic, from right to left where it should be.

| The number | The code | In Arabic |
| --- | --- | --- |
| ![A field for the phone number and a button that sends the code on WhatsApp](https://raw.githubusercontent.com/arabybot/whatsapp_otp_login/main/doc/phone.png) | ![A field for the code with a paste button, and a countdown to a new code](https://raw.githubusercontent.com/arabybot/whatsapp_otp_login/main/doc/code.png) | ![The same page in Arabic](https://raw.githubusercontent.com/arabybot/whatsapp_otp_login/main/doc/arabic.png) |

- **A paste button.** The WhatsApp message has a button that copies the code. One tap brings it back and signs in.
- **Arabic digits.** People type `٤٨٢٩١٣` on an Arabic keyboard, and `FilteringTextInputFormatter.digitsOnly` refuses it.
  This widget reads it.
- **A countdown** to the next code, and a way back to correct the number.
- **Your colours.** It is made of Material widgets and follows your theme.
- **No keys in the app.** It talks to your own server, which holds them.

Flutter 3.47 or newer. No native code, so it runs on every platform.

## Use

```yaml
dependencies:
  whatsapp_otp_login: ^1.0.0
```

```dart
WhatsAppOtpLogin(
  backend: OtpBackend.http(Uri.parse('https://example.com/api/login')),
  onSignedIn: (session) async {
    await const FlutterSecureStorage().write(key: 'token', value: session.token);
    // go to your home page
  },
)
```

The example app sends nothing, and every code in it is `482913`: run it to see the widget before you have a server.

## The server

`OtpBackend.http` makes two calls:

| Call | It sends | It expects |
| --- | --- | --- |
| `POST …/send` | `phone`, `language` | `request_id`, `phone` |
| `POST …/check` | `request_id`, `code`, `device`, `language` | `token`, `user` |

A refusal has a status such as 422 or 429, and may say a `reason` (`wrong`, `expired`, `too_many`, `wait`) and `retry_after`
in seconds. The widget has a sentence for each. A reason of your own is shown with the `message` you send with it.

**Laravel.** The package `arabybot/laravel-whatsapp-otp` answers exactly this, with one line in `routes/api.php`:

```php
Route::whatsappLoginApi('/login');
```

**Any other server**, written as two functions. With Firebase and the two functions of
[WhatsApp OTP in Firebase](https://arabybot.com/integrations/firebase?lang=en):

```dart
OtpBackend.from(
  send: (phone, language) async {
    await functions.httpsCallable('sendWhatsAppCode').call({'phone': phone});
    return OtpRequest(phone);
  },
  check: (id, code) async {
    try {
      final answer = await functions.httpsCallable('checkWhatsAppCode').call({'phone': id, 'code': code});
      return OtpSession(answer.data['token'] as String); // for FirebaseAuth.instance.signInWithCustomToken
    } on FirebaseFunctionsException catch (e) {
      throw OtpRefused(e.code == 'permission-denied' ? OtpReason.wrong : OtpReason.unavailable);
    }
  },
)
```

For Node.js the server side is explained in [WhatsApp OTP in Node.js](https://arabybot.com/integrations/nodejs?lang=en).

## Where the codes come from

The widget works with any service that sends codes. It is made by [ArabyBot](https://arabybot.com/?lang=en), which sells one:
the codes leave from a shared WhatsApp number, so you need no Meta account, no number of your own and no template. You top up
a balance, a code costs $0.03 in most Arab countries, and there is no monthly fee. What it costs next to SMS:
[Egypt](https://arabybot.com/guides/otp-providers-egypt?lang=en),
[Saudi Arabia](https://arabybot.com/guides/otp-providers-saudi?lang=en),
[Qatar](https://arabybot.com/guides/otp-providers-qatar?lang=en).

Do not put the keys of any such service in the app: whatever is packed inside an app can be taken out of it, and then other
people send codes at your cost.

## Your own words

```dart
WhatsAppOtpLogin(
  strings: OtpStrings(language: 'en', phoneTitle: 'Your WhatsApp number', …),
  …
)
```

Without `strings` the widget speaks Arabic in an Arabic app and English in any other.

## بالعربية

ودجت فلاتر لتسجيل الدخول برقم الهاتف برمز على واتساب بدل الرسائل القصيرة: خانة للرقم، وخانة للرمز فيها زر لصق، وعدّاد للرمز الجديد، ورسالة واضحة لكل خطأ، بالعربية والإنجليزية. يقرأ الأرقام العربية مثل ٤٨٢٩١٣. الشرح كاملًا مع كود الخادم: [رمز تحقق واتساب في Flutter](https://arabybot.com/integrations/flutter).

WhatsApp is a trademark of Meta.
