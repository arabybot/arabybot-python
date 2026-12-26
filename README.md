# WhatsApp message for Directus Flows

[![Tests](https://github.com/arabybot/directus-extension-whatsapp-message/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/directus-extension-whatsapp-message/actions/workflows/tests.yml)

A step for [Directus](https://directus.com) Flows that sends a WhatsApp message from your business number: a template that Meta approved, or a text to somebody who wrote to you in the last 24 hours. It goes through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected.

![A Flow that tells a customer on WhatsApp when the order is shipped](https://raw.githubusercontent.com/arabybot/directus-extension-whatsapp-message/main/docs/flow.png)

- **Template variables from the flow**, one field for each.
- **No double messages:** give a message a reference such as `order-1042-shipped`, and it goes once even if the flow runs again.
- **A failure path with a reason you can read:** no template with this name, a template still in review, a missing variable, a number without a country code.
- **Phone numbers as people write them:** `+20 100 123 4567`, `00201001234567` and `٠٠٢٠١٠٠١٢٣٤٥٦٧` are all accepted.
- **Sandboxed:** it can open `https://app.arabybot.com/api/v1/` and nothing else. It cannot read your database.
- The options are in English, and in Arabic when the Data Studio is in Arabic.

## Requirements

- Directus 10.10.7 or newer, self-hosted or in the cloud. Every change is tested on a running Directus 10, 11 and 12.
- An [ArabyBot](https://arabybot.com/pricing?lang=en) account with a WhatsApp number connected. ArabyBot is a paid service, and Meta charges for template messages by the country of the recipient.

## Install

In the Data Studio, open **Settings → Marketplace**, search for **whatsapp message** and press **Install Extension**.

Or add it to your own Directus image with `npm install directus-extension-whatsapp-message`, as in [Directus's guide](https://directus.com/docs/self-hosting/including-extensions).

## Send your first message

1. In ArabyBot, create a send key under *Developer tools*. It starts with `abk_`.
2. In a flow, add the operation **WhatsApp message**.
3. Paste the key, write the number and the name of an approved template, and add one value for each variable in its text.

![The options of the operation](https://raw.githubusercontent.com/arabybot/directus-extension-whatsapp-message/main/docs/options.png)

WhatsApp lets a business start a conversation only with a template. A plain text reaches people only within 24 hours of their last message to you.

## Example: tell the customer that the order is shipped

This is the flow in the first picture. The collection `orders` has the fields `customer`, `phone` and `status`.

| Step | Operation | Options |
| --- | --- | --- |
| Trigger | Event Hook, *Action (Non-Blocking)* | `items.update` in `orders` |
| `is_shipped` | Condition | `{ "$trigger": { "payload": { "status": { "_eq": "shipped" } } } }` |
| `order` | Read Data | `orders`, IDs `{{ $trigger.keys[0] }}` |
| `whatsapp` | WhatsApp message | number `{{ order.phone }}`, template `order_shipped`, variables `{{ order.customer }}` and `{{ order.id }}`, reference `order-{{ order.id }}-shipped` |
| on failure | Log to Console | `WhatsApp: {{ $last.message }}` |

To write to many people, give a list to the operation *Trigger Flow*: it runs a flow like this once for each item.

## Keep the key out of the database

Directus saves the options of an operation, and shows them in the flow's log. To keep the key out of both, put it in the environment of Directus:

```
ARABYBOT_SEND_KEY=abk_…
FLOWS_ENV_ALLOW_LIST=ARABYBOT_SEND_KEY
```

Then write `{{ $env.ARABYBOT_SEND_KEY }}` as the key. The log shows `--redacted:ARABYBOT_SEND_KEY--` in its place.

## What the operation gives

On the success path:

```json
{ "status": "accepted", "id": 512, "message_id": "wamid.…", "to": "201001234567", "duplicate": false }
```

`status` is `accepted` when WhatsApp took the message, and `queued` when it waits its turn. `duplicate` is true when the same reference was sent before, so nothing went this time.

On the failure path, `$last` has a `message` in words, a `code`, and the `http_status` when ArabyBot was asked:

| Code | What to do |
| --- | --- |
| `NO_KEY`, `HTTP_401` | The key is empty, mistyped or revoked. |
| `BAD_PHONE` | Write the number with its country code. |
| `EMPTY_VALUE` | A variable got nothing from the flow. |
| `TEMPLATE_NOT_FOUND` | The message lists the approved templates of your number. |
| `TEMPLATE_NOT_APPROVED` | Meta has not approved the template. |
| `BAD_VALUES` | The number of variables is not the template's. |
| `HTTP_409` | The person turned marketing messages off, or *Send from* is not your number. |
| `HTTP_422` | WhatsApp refused the message. For a text, the 24 hours have usually passed. |
| `HTTP_402` | The subscription ended, or the month's messages are used up. |
| `HTTP_429`, `HTTP_503` | Try again in a minute. |
| `NO_ANSWER` | There was no answer in 30 seconds. With a reference, it is safe to run the flow again. |

The fields and limits of the API are in [ArabyBot's guide to sending templates](https://arabybot.com/guides/api-send-whatsapp-template?lang=en).

## What leaves your server

The number and what you put in the options of the step, to `app.arabybot.com` over HTTPS. When ArabyBot refuses a template, the operation asks for the list of your templates to tell you why. It collects nothing else.

## Development

`npm install`, then `npm test` and `npm run build`. `npm run e2e -- 12.8.0` starts that version of Directus in Docker with the packed extension, and runs the flow above against a stand-in for ArabyBot. No message is sent.

---

Made by [ArabyBot](https://arabybot.com/?lang=en). Not affiliated with Directus or Meta. WhatsApp is a trademark of Meta. [MIT licence](https://github.com/arabybot/directus-extension-whatsapp-message/blob/main/LICENSE).
