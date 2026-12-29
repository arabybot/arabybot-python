# ArabyBot Python SDK

[![CI](https://github.com/arabybot/arabybot-python/actions/workflows/ci.yml/badge.svg)](https://github.com/arabybot/arabybot-python/actions/workflows/ci.yml)
[![PyPI](https://img.shields.io/pypi/v/arabybot.svg)](https://pypi.org/project/arabybot/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The official Python SDK for [ArabyBot](https://arabybot.com), the Arabic-first platform for selling and serving customers on WhatsApp, Messenger, Instagram and TikTok.

It covers ArabyBot's three public APIs:

- **WhatsApp send API**: send an approved template or a 24-hour text from your own system, and read each message's status.
- **WhatsApp verification codes (OTP)**: send a one-time code over WhatsApp and verify it.
- **Store API**: read orders and products, change an order's status, add tracking, and update stock and prices. It also checks the store's signed webhooks.

It needs Python 3.8 or newer and has no dependencies.

```bash
pip install arabybot
```

## Keys

| API | Key | Where to get it |
| --- | --- | --- |
| WhatsApp send | `abk_…` | ArabyBot dashboard → Developer tools |
| Verification codes | public key `ab_otp_…` + secret `sk_otp_…` | ArabyBot dashboard → OTP → your app |
| Store | `abst_…` (read or write) | Store settings → Connect other software → API keys |

Pass the keys to the client, or set them as environment variables: `ARABYBOT_SEND_KEY`, `ARABYBOT_OTP_PUBLIC_KEY`, `ARABYBOT_OTP_SECRET` and `ARABYBOT_STORE_KEY`. Keep the keys on your server.

```python
import os
from arabybot import ArabyBot

client = ArabyBot(
    send_key=os.environ["ARABYBOT_SEND_KEY"],
    store_key=os.environ.get("ARABYBOT_STORE_KEY"),
    otp_public_key=os.environ.get("ARABYBOT_OTP_PUBLIC_KEY"),
    otp_secret=os.environ.get("ARABYBOT_OTP_SECRET"),
)
```

## WhatsApp send API

### Send a template

```python
sent = client.whatsapp.send_template(
    to="966501234567",
    template="order_shipped",
    language="ar",
    variables=["Sara", "1042"],
    reference="order-1042-shipped",
)
print(sent["id"], sent["status"])  # 9183 accepted
```

`reference` is your own id for the message, up to 100 characters. If you send the same reference again, you get the first message back (`duplicate: True`) and no second message goes out. With a reference, the SDK can also safely try again after a lost answer.

### Send a text, list templates, check a message

```python
# Only inside the 24 hours after the customer's last message.
client.whatsapp.send_text(to="201001234567", text="Your order is on its way.")

templates = client.whatsapp.templates()["templates"]
# [{"name", "language", "category", "status", "body", "example"}, …]

status = client.whatsapp.message(sent["id"])["status"]
# accepted | queued | sent | delivered | read | failed

me = client.whatsapp.me()  # the key's name and the numbers it can send from
```

Use `from_="966…"` on a send to pick the sending number when the key has more than one.

## Verification codes (OTP)

```python
from arabybot import ArabyBotError

request_id = client.otp.send(phone="966501234567", lang="ar")["request_id"]

try:
    client.otp.verify(request_id, "482913")
    # verified
except ArabyBotError as e:
    if e.code == "invalid_code":
        print("Tries left:", e.attempts_remaining)
    else:
        raise

client.otp.resend(request_id)
client.otp.status(request_id)  # pending | verified | expired | consumed | failed
client.otp.ping()              # the app behind the key
```

When the secret is given, every request is signed (`X-Signature: sha256=…`). This matches the app's «Sign requests» setting. The SDK never retries a code limit (`cooldown`, `rate_limit_phone`) on its own: you get the error with `retry_after` and decide what to tell the person.

Codes can go out from ArabyBot's shared number, with no monthly fee and no Meta account. [WhatsApp OTP providers compared](https://arabybot.com/guides/whatsapp-otp-providers?lang=en) shows what the other ways cost.

## Store API

```python
store = client.store.info()

# One page (50 orders, newest first) …
page = client.store.orders(status="new", since="2026-12-01")
# page["orders"], page["has_more"]

# … or every matching order, page after page.
for order in client.store.each_order(status="confirmed"):
    print(order["number"], order["total"], order["currency"])

order = client.store.order("1042")["order"]

# These need a key with write access.
client.store.update_order_status("1042", "shipped", note="Sent with Aramex")
client.store.add_tracking("1042", carrier="Aramex", tracking_number="3456789012", url="https://track.example.com/3456789012")

for product in client.store.each_product():
    print(product["id"], product["name"], product["stock"])
client.store.update_stock(311, delta=-2)                 # or stock=40
client.store.update_stock(311, stock=12, variant_id=87)  # a product with sizes
client.store.update_price(311, 249, compare_at_price=299)
client.store.update_price(311, 249, compare_at_price=None)  # clears the old price
```

Order statuses are `new`, `confirmed`, `preparing`, `shipped`, `delivered`, `returned` and `cancelled` (`arabybot.ORDER_STATUSES`).

## Webhooks

The store sends `order.created` and `order.updated` to the addresses you add in its settings. Each request is signed with that webhook's secret. Check the signature against the **raw** body.

Flask:

```python
import os
from flask import Flask, request
from arabybot import ArabyBotError, verify_store_webhook

app = Flask(__name__)

@app.post("/arabybot/orders")
def orders():
    try:
        event = verify_store_webhook(request.get_data(), os.environ["ARABYBOT_WEBHOOK_SECRET"], request.headers)
    except ArabyBotError:
        return "", 400
    if event["event"] == "order.created":
        ...  # event["order"]: number, status, total, currency, items, …
    return "", 200
```

Django: `verify_store_webhook(request.body, secret, request.headers)`. FastAPI: `verify_store_webhook(await request.body(), secret, request.headers)`.

`verify_store_webhook` refuses a timestamp older than 5 minutes; change that with `tolerance` (seconds, 0 turns it off). `verify_otp_webhook` checks the `otp.verified` event an OTP app sends to its webhook address, signed with the app secret.

## Errors

Every failure raises `ArabyBotError`:

```python
try:
    client.whatsapp.send_template(to="966501234567", template="welcome")
except ArabyBotError as e:
    e.status       # 409
    e.code         # "TEMPLATE_NOT_APPROVED"
    e.message      # a readable explanation
    e.retry_after  # seconds, when ArabyBot asked you to wait
    e.body         # the full answer
```

Common codes:
- `NO_KEY`, `INVALID_KEY` and `unauthorized`: the key is missing or wrong.
- `NOT_IN_PLAN`: the account's plan does not include this API.
- `MONTHLY_LIMIT`: the plan's sending limit is used up.
- `TEMPLATE_NOT_FOUND` and `TEMPLATE_NOT_APPROVED`: a problem with the template.
- `read_only_key`: a store key without write access tried to change something.
- `transition_not_allowed`: that order status change is not allowed.
- `TIMEOUT` and `NETWORK`: no answer arrived.
- `BAD_RESPONSE`: the answer was not JSON.

## Retries and limits

The SDK waits and tries again after a `429` when the wait is 60 seconds or less (`max_retry_wait`). It also tries again after a lost answer or a `502`/`503`/`504`, but only for reads and for sends that carry a `reference`. It never repeats anything else, so a message or an order change is never sent twice. The send API allows 600 requests a minute per key, and the store API allows 120.

```python
ArabyBot(timeout=15, max_retries=3, max_retry_wait=30, app_info="my-shop/2.1")
```

`timeout` is in seconds. The `http` option takes any callable `(method, url, headers, body, timeout) -> (status, headers, body_bytes)` in place of the built-in urllib client, for tests or for your own HTTP stack.

## AI agents

- Strands Agents: [`examples/strands-agents`](https://github.com/arabybot/arabybot-python/tree/main/examples/strands-agents), two tools that list your approved templates and send one after a person says yes. The guide: https://arabybot.com/integrations/strands-agents?lang=en

## Mail to WhatsApp

[`postfix`](https://github.com/arabybot/arabybot-python/tree/main/postfix) holds a delivery agent for Postfix: mail for an address on your server goes out as a WhatsApp message, for cron, storage boxes, printers and everything else that can only send email. One file that does not need this package. The guide: https://arabybot.com/integrations/postfix?lang=en

[`exiftool`](https://github.com/arabybot/arabybot-python/tree/main/exiftool) holds settings for ExifTool that read the date from the names WhatsApp gives to photos, videos and voice notes, and write it back into the files. They do not need this package either.

## Other languages

- Node.js: [`@arabybot/sdk`](https://www.npmjs.com/package/@arabybot/sdk) ([source](https://github.com/arabybot/arabybot-node))
- PHP and Laravel: [`arabybot/arabybot-php`](https://packagist.org/packages/arabybot/arabybot-php) ([source](https://github.com/arabybot/arabybot-php))
- n8n: [`n8n-nodes-arabybot`](https://www.npmjs.com/package/n8n-nodes-arabybot) ([source](https://github.com/arabybot/n8n-nodes-arabybot))
- OpenAPI: [send](https://arabybot.com/openapi-send.json), [OTP](https://arabybot.com/openapi.json), [store](https://arabybot.com/openapi-store.json)

## Documentation

- Developers: https://arabybot.com/developers
- Send a WhatsApp template: https://arabybot.com/guides/api-send-whatsapp-template
- WhatsApp OTP API: https://arabybot.com/guides/whatsapp-otp-api
- Store API (orders): https://arabybot.com/guides/store-api-orders
- Store webhooks: https://arabybot.com/guides/store-webhooks
- Support: support@arabybot.com

---

<div dir="rtl">

## بالعربي

الحزمة الرسمية لعربي بوت على Python. تبعت منها قوالب ورسائل واتساب من نظامك، وأكواد التحقق على واتساب، وتقرأ طلبات متجرك ومنتجاته وتحدّث الحالة والشحن والمخزون والسعر. وكمان بتتأكد من توقيع تنبيهات المتجر، وتشتغل مع Django و Flask و FastAPI.

```bash
pip install arabybot
```

المفاتيح بتطلّعها من لوحة عربي بوت: «أدوات المطورين» لمفتاح الإرسال، وتطبيق «أكواد التحقق» للمفتاح العام والسر، وإعدادات المتجر لمفتاح المتجر.

الشرح الكامل في صفحة المطورين: https://arabybot.com/developers

</div>

## License

MIT
