# WhatsApp messages for Medusa

[![Tests](https://github.com/arabybot/medusa-notification-whatsapp/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/medusa-notification-whatsapp/actions/workflows/tests.yml)

Tells your customers on WhatsApp that their order was placed, shipped, delivered or canceled, and gives your own workflows a `whatsapp` channel. Messages go from your business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected.

![The setting in medusa-config.ts and the WhatsApp message that the customer gets](https://raw.githubusercontent.com/arabybot/medusa-notification-whatsapp/main/docs/message.png)

- **Order messages without code**: name the template and say what goes into it.
- **No double messages**: the same event sends once, even when Medusa or a worker runs it again.
- **Phone numbers as customers type them**: `0100 123 4567` with an address in Egypt goes to `201001234567`. Arabic digits are read too.
- **A reason you can read** when a message does not go: no template with this name, an empty variable, a number that is not complete.
- **In Medusa's records**: every message is a notification of its order, with its status and WhatsApp's own id.

## Requirements

- Medusa 2.8.8 or newer.
- An [ArabyBot](https://arabybot.com/pricing?lang=en) account with a WhatsApp number connected. ArabyBot is a paid service, and Meta charges for template messages by the country of the recipient.
- Your customers' consent to WhatsApp messages. Ask for it at the checkout.

## Install

```bash
npm install medusa-notification-whatsapp
```

In ArabyBot, create a send key under *Developer tools* and put it in the environment of Medusa:

```bash
ARABYBOT_SEND_KEY=abk_…
```

Then add the plugin and its provider to `medusa-config.ts`:

```ts
module.exports = defineConfig({
  // ...
  plugins: [
    {
      resolve: "medusa-notification-whatsapp",
      options: {
        messages: {
          placed: {
            template: "order_confirmed",
            variables: (order) => [order.shipping_address.first_name, order.display_id],
          },
          shipped: {
            template: "order_shipped",
            variables: (order, shipment) => [order.display_id, shipment.labels[0]?.tracking_number ?? "-"],
          },
        },
      },
    },
  ],
  modules: [
    {
      resolve: "@medusajs/medusa/notification",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/notification-local",
            id: "local",
            options: { channels: ["feed"] },
          },
          {
            resolve: "medusa-notification-whatsapp/providers/whatsapp",
            id: "whatsapp",
            options: {
              channels: ["whatsapp"],
              apiKey: process.env.ARABYBOT_SEND_KEY,
              language: "en",
            },
          },
        ],
      },
    },
  ],
})
```

`notification-local` is Medusa's own provider for the messages in the admin. Keep it, or the ones you already have, beside this one.

WhatsApp lets a business start a conversation only with a [template that Meta approved](https://arabybot.com/guides/api-send-whatsapp-template?lang=en). The template of the first message above would be *Hello {{1}}, we received your order {{2}}.*

## Order messages

Set any of these four under `messages`. The ones you leave out send nothing.

| Message | When |
| --- | --- |
| `placed` | The customer completed the order |
| `shipped` | You marked a fulfillment as shipped, unless you chose not to notify the customer |
| `delivered` | You marked a fulfillment as delivered |
| `canceled` | The order was canceled |

| Option of a message | What it takes |
| --- | --- |
| `template` | The name of an approved template |
| `variables` | One value for each variable in its text |
| `language` | The language code of the template, when it is not the one of the provider |
| `header`, `buttons` | The values of a header and of link buttons, for templates that have them |
| `when` | A function. If it returns `false`, this order gets no message |

Each of them, except `template`, can be a function of the order and, for `shipped` and `delivered`, of the shipment:

```ts
placed: {
  template: "cod_order_confirmed",
  variables: (order) => [
    order.shipping_address.first_name,
    new Intl.NumberFormat("ar-EG", { style: "currency", currency: order.currency_code }).format(order.total),
  ],
  language: (order) => (order.shipping_address.country_code === "eg" ? "ar" : "en"),
  when: (order) => order.metadata?.whatsapp_consent === true, // needs fields: ["metadata"], see below
},
```

The order has `id`, `display_id`, `email`, `currency_code`, `total`, `customer`, `shipping_address`, `billing_address` and the `title` and `quantity` of its `items`. For more, name the fields beside `messages`: `fields: ["metadata", "payment_collections.status"]`. The message goes to the phone of the shipping address, then to the one of the account, then to the one of the billing address.

## From your own workflows

```ts
import { Modules } from "@medusajs/framework/utils"

await container.resolve(Modules.NOTIFICATION).createNotifications({
  to: "+201001234567",
  channel: "whatsapp",
  template: "back_in_stock",
  data: { variables: ["Linen shirt"], language: "en" },
  idempotency_key: `back-in-stock-${variant.id}-${customer.id}`,
})
```

To answer a customer who wrote to you in the last 24 hours, leave `template` out and give `content: { text: "…" }`.

## What leaves your server

The customer's number, the name of the template and the values you put into it go to `app.arabybot.com` over HTTPS. The plugin collects nothing else.

## Development

`npm install`, `npm run build`, then `npm test`. `test/shop/shop.sh` starts Medusa's starter shop with the packed plugin, buys something as a customer, ships and cancels it as the admin, and compares what reaches a stand-in for ArabyBot. No message is sent. The workflow of this repository does this with Medusa 2.8.8, 2.12.6, 2.18.0 and 2.25.5.

---

Made by [ArabyBot](https://arabybot.com/?lang=en), written with an AI assistant. Not affiliated with Medusa or Meta. WhatsApp is a trademark of Meta. [MIT licence](https://github.com/arabybot/medusa-notification-whatsapp/blob/main/LICENSE). Mistakes and wishes: [issues](https://github.com/arabybot/medusa-notification-whatsapp/issues) or support@arabybot.com.
