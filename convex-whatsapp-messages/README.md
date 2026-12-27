# WhatsApp messages for Convex

[![Tests](https://github.com/arabybot/convex-whatsapp-messages/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/convex-whatsapp-messages/actions/workflows/tests.yml) [![npm](https://img.shields.io/npm/v/convex-whatsapp-messages)](https://www.npmjs.com/package/convex-whatsapp-messages)

A [Convex component](https://www.convex.dev/components) that sends WhatsApp messages from your mutations and keeps their status where your app can subscribe to it. Messages go from your business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected.

![A WhatsApp message and its way from queued to read](https://raw.githubusercontent.com/arabybot/convex-whatsapp-messages/main/docs/thumbnail.png)

```ts
// In the same mutation that ships the order. If the mutation fails, no message goes.
await whatsapp.send(ctx, {
  to: order.phone,
  template: "order_shipped",
  language: "en",
  variables: [order.customer, id],
  reference: `shipped-${id}`,
});
```

- **Part of your transaction.** A message is queued when your mutation commits. One that throws sends nothing.
- **Once per reference.** `shipped-1042` goes to the customer once, even when a mutation or a client runs it again.
- **Tried again when it should be.** After a timeout or a busy answer it waits 10 seconds, then longer, up to 3 hours. A wrong template name or key fails at once.
- **Live status.** `queued`, `accepted`, `sent`, `delivered`, `read` or `failed`: a `useQuery` on it updates by itself.
- **A reason you can read** when a message does not go, and a mutation of yours that is called on each change.

## What you need

- Convex 1.52 or newer.
- An [ArabyBot](https://arabybot.com/pricing?lang=en) account with a WhatsApp number connected. ArabyBot is a paid service, and Meta charges for template messages by the country of the recipient.
- Your customers' consent to WhatsApp messages.

## Install

```bash
npm install convex-whatsapp-messages
```

In ArabyBot, create a send key under *Developer tools*, and give it to your deployment:

```bash
npx convex env set ARABYBOT_SEND_KEY
```

Then add the component in `convex/convex.config.ts`:

```ts
import whatsapp from "convex-whatsapp-messages/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api.js";

const app = defineApp({ env: { ARABYBOT_SEND_KEY: v.string() } });
app.use(whatsapp, {
  env: {
    ARABYBOT_SEND_KEY: app.env.ARABYBOT_SEND_KEY,
    // Optional: a mutation of yours, called each time a status changes.
    ON_STATUS: internal.orders.onStatus,
  },
});

export default app;
```

## Send

```ts
import { WhatsApp } from "convex-whatsapp-messages";
import { components } from "./_generated/api.js";

const whatsapp = new WhatsApp(components.whatsapp);
```

`whatsapp.send(ctx, message)` works in mutations and actions and gives the message's id.

| Field | |
| --- | --- |
| `to` | The number with its country code. `+20 100 123 4567`, `0020…` and `٢٠١٠٠…` are all read. |
| `template`, `language` | An approved template and its language, like `"ar"`. |
| `variables` | The values of its body, in order. |
| `header` | The link of its picture, video or document, or the text of its header variable. |
| `buttons` | The values of its variable buttons. |
| `text` | Instead of a template: a plain text. WhatsApp takes one only in the 24 hours after the customer's last message. |
| `reference` | Your own name for the message, up to 100 characters. Each reference is sent once. |
| `from` | The number to send from, when the account has more than one. |

A message that cannot be right, such as a number without its country code or an empty variable, throws in your mutation, before anything is saved.

## Show the status

```ts
import { messageValidator } from "convex-whatsapp-messages";

export const message = query({
  args: { id: v.id("orders") },
  returns: v.union(v.null(), messageValidator),
  handler: async (ctx, { id }) => {
    const order = await ctx.db.get("orders", id);
    return order?.message ? await whatsapp.get(ctx, order.message) : null;
  },
});
```

`whatsapp.list(ctx, { to, limit })` gives the newest messages of everybody, or of one number.

## Act on a change

```ts
import { onStatusArgs } from "convex-whatsapp-messages";

export const onStatus = internalMutation({
  args: onStatusArgs,
  returns: v.null(),
  handler: async (ctx, { message }) => {
    if (message.status === "failed") {
      // message.reference tells which order it was, message.error.text why.
    }
    return null;
  },
});
```

The status is read from ArabyBot 10 seconds after a message is taken, then after 1, 5 and 30 minutes, and 2, 8 and 24 hours. It stops at `read` or `failed`. A message that is read two days later therefore stays `delivered`.

## Old messages

Nothing is deleted by itself. To keep 90 days, call `whatsapp.clear(ctx, 90)` in a daily [cron job](https://docs.convex.dev/scheduling/cron-jobs) of your app. It deletes up to 500 messages in one call and gives their number. A reference that was deleted can be sent again.

## Test your app

```ts
import { convexTest } from "convex-test";
import whatsapp from "convex-whatsapp-messages/test";

const t = convexTest(schema, modules);
whatsapp.register(t);
```

## What leaves your deployment

The customer's number, the reference, the template's name and the values you put into it, or your text, go to `app.arabybot.com` over HTTPS. Do not put a password or a card number in a message. The component keeps the messages in its own tables, which the rest of your app cannot read directly.

## Development

`npm install`, `npx convex init`, `npm run build:codegen`, then `npm test`. [`example/convex`](example/convex) is a small app with orders. The workflow of this repository starts it on a local Convex deployment with a key that ArabyBot does not know, so no message is sent.

---

Made by [ArabyBot](https://arabybot.com/?lang=en), written with an AI assistant. Not affiliated with Convex or Meta. WhatsApp is a trademark of Meta. [MIT licence](LICENSE). Mistakes and wishes: [issues](https://github.com/arabybot/convex-whatsapp-messages/issues) or support@arabybot.com.
