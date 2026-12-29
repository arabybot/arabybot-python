---
name: arabybot-sdk
description: Write Node.js or TypeScript code that sends WhatsApp messages, verifies phone numbers with one-time codes (OTP) or reads and updates an ArabyBot store's orders, stock and prices, with the @arabybot/sdk package. Use when a project needs order, invoice or booking messages over WhatsApp, phone verification, or a link between a shop and another system, or when the code already imports @arabybot/sdk.
license: MIT
compatibility: Node.js 18 or newer. Sending needs an ArabyBot account and its API key.
---

# ArabyBot SDK for Node.js

The package talks to [ArabyBot](https://arabybot.com/?lang=en), which sends WhatsApp messages from a business's own number and runs its shop. The APIs behind it are described in the [developer documentation](https://arabybot.com/developers?lang=en).

The exact types of every call are in [`../../src/index.d.ts`](../../src/index.d.ts), and longer examples in [`../../README.md`](../../README.md). Read the types before writing a call that is not shown here. Do not guess names of fields.

## Before writing code

1. Look at how the project runs: a server, a queue worker, a scheduled job. The SDK belongs there and never in a browser or a mobile app.
2. Choose the part that is needed. Each one has its own key, read from the environment:

| Part | Calls | Environment variable |
|---|---|---|
| WhatsApp messages | `arabybot.whatsapp.…` | `ARABYBOT_SEND_KEY` |
| Verification codes | `arabybot.otp.…` | `ARABYBOT_OTP_PUBLIC_KEY`, `ARABYBOT_OTP_SECRET` |
| Store orders and products | `arabybot.store.…` | `ARABYBOT_STORE_KEY` |

3. Never ask for a key in the chat, never print one, and never write one into a file that is committed. Add the variable's name to `.env.example` with an empty value.

```bash
npm install @arabybot/sdk
```

```js
import ArabyBot, { ArabyBotError } from '@arabybot/sdk'; // require() works too
const arabybot = new ArabyBot(); // reads the variables above
```

## Send a WhatsApp message

A template that Meta has approved can go out at any time. A free text can go out only inside the 24 hours after the customer's last message.

```js
const { templates } = await arabybot.whatsapp.templates(); // name, language, status, body

const sent = await arabybot.whatsapp.sendTemplate({
  to: '966501234567',              // country code first, digits only
  template: 'order_shipped',
  language: 'ar',
  variables: ['Sara', '1042'],     // {{1}}, {{2}} in the order of the template's body
  reference: 'order-1042-shipped',
});

const { status } = await arabybot.whatsapp.message(sent.id); // … delivered, read or failed
```

- Read the template's `body` first and match the variables to it. An unapproved template answers `TEMPLATE_NOT_APPROVED`.
- How a template is written and approved: [sending a WhatsApp template from code](https://arabybot.com/guides/api-send-whatsapp-template?lang=en).
- Always give a `reference` made from the event (`invoice-88-paid`), never from the time or a random number. Sending it again returns the first message with `duplicate: true`, so a job that runs twice sends once.
- Send from a queue or a job, not inside the request that takes the order.

## Verify a phone number

```js
const { request_id } = await arabybot.otp.send({ phone: '966501234567', lang: 'ar' });
// keep request_id in the server's session, then, with the code the person typed:
await arabybot.otp.verify({ request_id, code }); // throws when the code is wrong
```

Decide on the server from the result of `verify` alone. Limit the requests of one visitor, and show the wait from `err.retryAfter`.

## Orders, stock and prices

```js
for await (const order of arabybot.store.eachOrder({ status: 'confirmed' })) { /* … */ }
await arabybot.store.addTracking('1042', { carrier: 'Aramex', number: '3456789012' });
await arabybot.store.updateStock(311, { delta: -2 }); // or { stock: 40 }; add variant_id for a size
```

Changes need a key with write access; a read key answers `read_only_key`. These calls change a real shop: show the person what will change before running them, and start with one product or one order.

## Webhooks

Check the signature against the raw body, before any JSON parser touches it:

```js
import { verifyStoreWebhook } from '@arabybot/sdk';

app.post('/arabybot/orders', express.raw({ type: 'application/json' }), (req, res) => {
  let event;
  try {
    event = verifyStoreWebhook({ body: req.body, headers: req.headers, secret: process.env.ARABYBOT_WEBHOOK_SECRET });
  } catch {
    return res.sendStatus(400);
  }
  res.sendStatus(200); // answer first, work afterwards; the same event can arrive twice
});
```

## Errors

Every failure throws `ArabyBotError` with `status`, `code`, `message` and `retryAfter`.

| `code` | What to do |
|---|---|
| `NO_KEY`, `INVALID_KEY`, `unauthorized` | The variable is missing or wrong. Tell the person which one |
| `NOT_IN_PLAN`, `MONTHLY_LIMIT` | The account's plan. Stop and say so |
| `TEMPLATE_NOT_FOUND`, `TEMPLATE_NOT_APPROVED` | Check the name and the language, or wait for the approval |
| `transition_not_allowed` | That change of an order's status is not allowed |
| `TIMEOUT`, `NETWORK` | Try again with the same `reference`. Without one, do not: the first may have gone out |

The SDK already waits and repeats after a `429` and after lost answers that are safe to repeat. Do not wrap it in a second retry loop.

## Test without sending

Pass a `fetch` of your own, and no message leaves the machine:

```js
const arabybot = new ArabyBot({
  sendKey: 'test',
  fetch: async () => new Response(JSON.stringify({ success: true, id: 1, message_id: null, status: 'accepted', to: '966501234567' }), { status: 200 }),
});
```

Before going live, send one message to the developer's own phone with their consent, and run the same job twice: one message must arrive.
