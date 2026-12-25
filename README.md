# WhatsApp gateway for RabbitMQ

[![Tests](https://github.com/arabybot/rabbitmq-whatsapp/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/rabbitmq-whatsapp/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Your services put a small JSON message in a [RabbitMQ](https://www.rabbitmq.com) queue, and this program sends it on WhatsApp from your own business number. None of them needs a WhatsApp library, a key or a retry loop of its own.

It is one program without dependencies, or one container. It sends through [ArabyBot](https://arabybot.com/?lang=en) and the official WhatsApp Business API. [The set-up step by step](https://arabybot.com/integrations/rabbitmq?lang=en), also in [Arabic](https://arabybot.com/integrations/rabbitmq) and [French](https://arabybot.com/integrations/rabbitmq?lang=fr).

## What you need

- RabbitMQ 3.13 or 4.x. Every change is tested against 3.13, 4.0, 4.1, 4.2 and the newest 4.x, with classic and quorum queues.
- An ArabyBot account whose plan has Developer tools, a WhatsApp number connected to it, and a send key from the dashboard. The key starts with `abk_`.
- A template that Meta approved, for messages to people who did not write to you in the last 24 hours.

## Start it

```bash
docker run -d --name whatsapp --restart unless-stopped \
  -e RABBITMQ_URL='amqp://user:password@rabbitmq:5672/' \
  -e ARABYBOT_SEND_KEY \
  arabybot/rabbitmq-whatsapp:1 -queue whatsapp
```

Without Docker, take the program for your system from [the latest release](https://github.com/arabybot/rabbitmq-whatsapp/releases/latest), or build it with Go 1.24 or newer:

```bash
go install github.com/arabybot/rabbitmq-whatsapp@latest
RABBITMQ_URL='amqp://user:password@localhost/' ARABYBOT_SEND_KEY='abk_…' rabbitmq-whatsapp -queue whatsapp
```

The queue has to exist, because only you know which kind it should be. Declare it durable, and as a quorum queue when RabbitMQ runs on several nodes.

## The messages

An approved template, with the values for `{{1}}` and `{{2}}`:

```json
{
  "to": "201001234567",
  "template": "order_shipped",
  "language": "en",
  "variables": ["Sara", "1042"],
  "reference": "order-1042-shipped"
}
```

A template whose variables have names, an image or a document on top, and the value of a link button:

```json
{
  "to": "201001234567",
  "template": "invoice_ready",
  "language": "ar",
  "variables": {"name": "سارة", "amount": "450"},
  "header": "https://example.com/invoices/1042.pdf",
  "buttons": ["1042"],
  "reference": "invoice-1042"
}
```

A plain text, for somebody who wrote to you in the last 24 hours:

```json
{"to": "201001234567", "text": "Your order is at the door.", "reference": "order-1042-door"}
```

| Field | |
|---|---|
| `to` | the phone with its country code |
| `template`, `language` | the template's name, and its language when it has several |
| `variables` | texts, as a list or by name. Numbers go in quotation marks |
| `header`, `buttons` | the template's header value, and the values of its buttons |
| `text` | up to 4,096 characters, in place of a template |
| `from` | one of your numbers, when the key can send from more than one |
| `reference` | your own name for this message, up to 100 characters. The same reference is never sent twice |

A field with another name is refused rather than ignored, so a slip such as `variable` does not reach a customer as an empty message.

Publishers in [Python](examples/publish.py), [PHP](examples/publish.php) and [Node.js](examples/publish.mjs) are in the repository, and run with every test.

## What happens to a message

- **It is sent.** ArabyBot answered with its number, and only then is the message acknowledged. When the program or the machine stops before that, RabbitMQ hands the message out again, and its `reference` keeps the customer from getting it twice. Give every message one. A `message_id` set by the publisher is used when it has none.
- **It cannot be sent now.** On a busy answer or a broken connection it is tried again for up to seven minutes, with growing pauses.
- **It can never be sent**, because the template does not exist or the phone is wrong, or the tries ran out. It moves to the queue `whatsapp.failed` with the reason in three headers: `x-whatsapp-error` (such as `TEMPLATE_NOT_FOUND`), `x-whatsapp-reason` (a sentence) and `x-whatsapp-queue`. Repair it and publish it again, or move it back with the Shovel plugin.
- **The account cannot send**, because the key was revoked or the subscription ended. The program stops taking messages and everything stays in your queue. It asks again every few minutes and goes on by itself.

A message with neither `reference` nor `message_id` is not tried again after a broken connection, because it may have arrived. It goes to the failed queue, where you decide.

### Hear back

Set `reply_to` and `correlation_id`, as RabbitMQ's RPC pattern does, and the answer comes to that queue:

```text
{"success": true, "id": 9183, "status": "accepted", "duplicate": false}
{"success": false, "error_code": "TEMPLATE_NOT_FOUND", "message": "…"}
```

`accepted` means that WhatsApp took the message. Whether the phone got it and it was read, [the API's status call](https://arabybot.com/developers?lang=en) tells by its `id`.

## Settings

| Flag | Environment | |
|---|---|---|
| | `RABBITMQ_URL` | `amqp://…`, or `amqps://…` for TLS |
| | `ARABYBOT_SEND_KEY` | the send key |
| `-queue` | `QUEUE` | the queue to take messages from |
| `-failed-queue` | `FAILED_QUEUE` | default: the queue's name and `.failed`. It is created when it is missing |
| `-from` | `FROM` | the number for messages that do not name one |
| `-workers` | | how many messages are sent at the same time (4). `1` keeps the order of the queue |
| `-health` | | an address such as `:8080` that answers `200` while messages are taken and `503` while they are not |

For Docker and Kubernetes secrets, `RABBITMQ_URL_FILE` and `ARABYBOT_SEND_KEY_FILE` name a file to read instead.

The RabbitMQ user needs `read` on the queue and `write` on the default exchange. It needs `configure` on the failed queue only for creating it the first time.

Several copies can run side by side on the same queue. Phone numbers are shortened in the log, and the text of messages is never written there.

## Limits

- It sends. What customers answer arrives in your ArabyBot inbox and does not come back through RabbitMQ.
- Streams are not supported, because a stream keeps its messages after they were read.
- The tests use a stand-in for ArabyBot's API, so no real message goes out from them.

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. MIT licence. RabbitMQ is a trademark of Broadcom, which has no part in this program.
