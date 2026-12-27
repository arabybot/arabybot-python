# WhatsApp link guard

[![Tests](https://github.com/arabybot/whatsapp-link-guard/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/whatsapp-link-guard/actions/workflows/tests.yml)

A `wa.me` link on a website shows the phone number to every program that reads the page. With this guard the number stays on the server and is handed out only after [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) or [hCaptcha](https://www.hcaptcha.com/) has accepted the visitor.

- The page holds a button and no number.
- Nothing is loaded from Cloudflare or hCaptcha until somebody presses the button.
- The server part runs on Cloudflare Workers and Pages, Node 18 and later, Deno and Bun, or as one PHP file on ordinary hosting.
- No dependencies. The visitor's address is not passed on unless you ask for it, and nothing is stored.

It stops programs that collect numbers from pages. A person who solves the check still gets the number, and a number that was public before may already be in such lists.

The guide with a live demo, in Arabic, English and French: https://arabybot.com/integrations/whatsapp-captcha

## 1. The button

Copy [`browser/guard.js`](browser/guard.js) to your site and add:

```html
<button type="button" data-whatsapp-guard="/whatsapp" data-sitekey="YOUR_SITE_KEY">Chat on WhatsApp</button>
<script src="/guard.js" defer></script>
```

| Attribute | Meaning |
|---|---|
| `data-whatsapp-guard` | The address of the server part |
| `data-sitekey` | The public key of your widget |
| `data-service` | `turnstile` (default) or `hcaptcha` |
| `data-contact` | Which number, when the server knows several |
| `data-theme` | `light` (default) or `dark` |
| `data-open="no"` | Show the link and wait for a second press instead of opening WhatsApp at once |

When the check passes, the button becomes an ordinary link with the same classes, the number appears under it and WhatsApp opens. The messages follow the page's `lang`: Arabic, English or French. The link fires a `whatsapp-guard` event, if you count clicks.

## 2a. The server part on Cloudflare Workers

```sh
npm install whatsapp-link-guard
```

```js
import { whatsappLinkGuard } from 'whatsapp-link-guard';

export default {
  fetch: (request, env) => whatsappLinkGuard({
    secret: env.TURNSTILE_SECRET,
    phone: env.WHATSAPP_NUMBER,          // 201001234567
    text: 'Hello, I have a question about an order',
  })(request),
};
```

Put both values in with `npx wrangler secret put`. A complete example is in [`examples/worker`](examples/worker). The returned function takes a `Request` and gives a `Response`, so it also works as a Pages Function, a Hono or Next.js route handler, and in Deno and Bun.

## 2b. The server part in PHP

Copy [`php/whatsapp-link-guard.php`](php/whatsapp-link-guard.php) next to a small file, say `whatsapp.php`, and point the button to it:

```php
<?php
require __DIR__ . '/whatsapp-link-guard.php';

whatsapp_link_guard([
    'service' => 'hcaptcha',
    'secret'  => getenv('HCAPTCHA_SECRET'),
    'phone'   => '201001234567',
    'text'    => 'أهلًا، عندي سؤال عن طلب',
]);
```

## Options

| Option | Meaning |
|---|---|
| `service` | `turnstile` (default) or `hcaptcha` |
| `secret` | The secret key of that service |
| `phone`, `text` | The number in international form, and the message already written when the chat opens |
| `contacts` | Several numbers: `{ sales: { phone, text }, support: { phone, text } }`, chosen with `data-contact` |
| `hostnames` | Accept only checks solved on these host names |
| `ip` | JavaScript only: a function that returns the visitor's address, if you want it sent to the service |
| `timeout` | How long to wait for the service: milliseconds in JavaScript (8000), seconds in PHP (8) |

A form without any script works too. Put the service's own widget in a form that posts to the same address, and the answer is a redirect to WhatsApp.

## Answers

| Status | `error` | When |
|---|---|---|
| 200 / 303 | | `{ "number": "+20…", "url": "https://wa.me/…" }`, or a redirect when the request did not ask for JSON |
| 400 | `missing-token`, `unknown-contact` | The request is incomplete |
| 403 | `refused`, `other-site` | The service refused the token, or it was solved on another site |
| 405 | `method` | Anything but POST |
| 502 | `service-unreachable` | The service did not answer in time |

## Try it without keys

Both services publish keys for testing. Turnstile: site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`. hCaptcha: site key `10000000-ffff-ffff-ffff-000000000001`, secret `0x0000000000000000000000000000000000000000`. They accept everybody, so they protect nothing.

## Development

```sh
npm install
npm test                                   # Node and PHP
LIVE=1 npm test                            # also asks the real services, with their test keys
CHROME=/path/to/chrome npm run test:browser
bash test/worker.sh                        # in Cloudflare's runtime
```

Made by [ArabyBot](https://arabybot.com/?lang=en), whose AI agent answers customers on WhatsApp. MIT licence. Not affiliated with WhatsApp, Cloudflare or hCaptcha.
