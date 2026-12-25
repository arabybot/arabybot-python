# hono-whatsapp-otp

Confirm a visitor's phone number in a [Hono](https://hono.dev) app: the visitor types a number, gets a one-time code on
WhatsApp, and types it back. After that the number is in `c.get('phone')`.

```js
import { Hono } from 'hono'
import { whatsappOtp } from 'hono-whatsapp-otp'

const app = new Hono()
const otp = whatsappOtp({ countries: ['20', '966'] })

app.route('/phone', otp.routes)
app.get('/account', otp.required, (c) => c.text(`Hello ${c.get('phone')}`))

export default app
```

It works on Cloudflare Workers, Node.js, Bun and Deno, with Hono 4.6 or later and Hono 5. There is nothing to store: the
visit is kept in two signed cookies.

The codes are made, sent and checked by [ArabyBot](https://arabybot.com) through the official WhatsApp Business API. ArabyBot
is a paid service with a trial, and Meta charges each code by the recipient's country.

[Setup, step by step, with a ready form](https://arabybot.com/integrations/hono?lang=en) · [بالعربي](https://arabybot.com/integrations/hono)

## Keys

Create an app under *OTP* in ArabyBot's dashboard, then set three variables:

| Variable | Value |
| --- | --- |
| `ARABYBOT_OTP_PUBLIC_KEY` | the app's public key, `ab_otp_…` |
| `ARABYBOT_OTP_SECRET` | the app's secret, `sk_otp_…`; it signs every request |
| `WHATSAPP_OTP_COOKIE_SECRET` | 32 random characters or more, for the cookies |

On Workers use `wrangler secret put`. To name them differently, pass a function:
`whatsappOtp((c) => ({ publicKey: c.env.OTP_KEY, … }))`.

## Addresses

All of them speak JSON. With `app.route('/phone', otp.routes)`:

| Request | Answer |
| --- | --- |
| `POST /phone/send` `{"phone": "0100 123 4567"}` | `{"sent": true, "phone": "201001234567", "expiresIn": 300}` |
| `POST /phone/verify` `{"code": "482913"}` | `{"verified": true, "phone": "201001234567"}` |
| `GET /phone` | `{"verified": true, "phone": "…"}` or `{"verified": false}` |
| `DELETE /phone` | `204`; the number is no longer confirmed |

A refusal has an `error`:

| `error` | Status | Meaning |
| --- | --- | --- |
| `invalid_phone` | 422 | not a number, or not from your `countries` |
| `wrong_code` | 422 | with `attemptsLeft` |
| `code_expired` | 410 | ask for a new code |
| `too_many_attempts` | 429 | ask for a new code |
| `wait` | 429 | with `retryAfter` in seconds, also as a `Retry-After` header |
| `not_allowed` | 403 | your own `allow` said no |
| `unavailable` | 503 | a key, the plan or the balance; the reason goes to `onError` or the log, never to the visitor |

Numbers and codes may be typed with Arabic digits (`٠١٢٣`), Persian digits, spaces or dashes.

## Options

| Option | Default | |
| --- | --- | --- |
| `countries` | all | country codes that may ask for a code; the first one completes local numbers such as `0100…` |
| `lang` | `ar` | language of the message |
| `maxAge` | `86400` | seconds a number stays confirmed |
| `allow(c, phone)` | – | your own limit before a code is sent |
| `onVerified(c, phone)` | – | open your own session; a `Response` you return replaces the answer |
| `onError(c, code)` | log | errors that are yours to repair |
| `cookie` | `wa_otp` | start of the cookies' names |

## Before you open it to the public

- **Set `countries`.** Each code costs money, and bots ask for codes to expensive destinations. A short list stops most of it.
- **Limit by visitor.** ArabyBot limits codes for each number and each app. A limit for each address is yours, for example
  with [hono-rate-limiter](https://github.com/rhinobase/hono-rate-limiter) in front of `/phone/send`, or a captcha in `allow`.
- **A confirmed number is a cookie.** It cannot be called back before `maxAge` ends. For sessions you can end from the server,
  set `maxAge: 0` and open your own session in `onVerified`.
- **A new number is a new owner, sooner or later.** Phone companies give old numbers to other people, so do not let a number
  alone open an old account with something valuable in it.

## Licence

MIT. Made by [ArabyBot](https://arabybot.com?lang=en).
