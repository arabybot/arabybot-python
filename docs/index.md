# ArabyBot for Python

`arabybot` is the Python client for ArabyBot's three APIs. With it a program of yours can:

- send WhatsApp messages from approved templates, answer a customer with a text, and read what became of a message,
- send a verification code over WhatsApp and check what the person typed,
- read the orders and products of an ArabyBot store, move orders on, and keep stock and prices in step with another system,
- check that a webhook really came from your store.

It needs Python 3.8 or newer and nothing else.

```{code-block} python
from arabybot import ArabyBot

client = ArabyBot(send_key="abk_...")
client.whatsapp.send_template(
    to="966501234567", template="order_shipped", language="en", variables=["Sara", "1042"]
)
```

You need an ArabyBot account to send for real. You do not need one to learn and to write your program: these pages come with a [practice
server](practice.md) that answers like the API and sends nothing. Everything you see on them was run against it, so the ids and names are made
up, and the shape of the answers is the real one.

## Where to begin

- [Tutorial](tutorial.md): a small program that tells customers their order was shipped, from an empty folder to a working command.
- [Install and keys](install.md): which key does what, and where to keep it.
- Guides for one job: [WhatsApp messages](howto/whatsapp.md), [verification codes](howto/otp.md), [store orders and stock](howto/store.md),
  [webhooks](howto/webhooks.md), [errors and trying again](howto/errors.md), [tests](howto/testing.md).
- Reference: [the client](reference/client.md), [error codes](reference/codes.md), [webhook functions](reference/webhooks.md).
- [Troubleshooting](troubleshooting.md).

The API itself, for other languages and tools: [ArabyBot for developers](https://arabybot.com/developers?lang=en). Login codes have their own guide: [WhatsApp OTP API](https://arabybot.com/guides/whatsapp-otp-api?lang=en).

Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. MIT licence.

## بالعربية

المكتبة الرسمية لعربي بوت بلغة Python: ترسل رسائل واتساب بالقوالب المعتمدة، وترسل رموز التحقق وتفحصها، وتقرأ طلبات المتجر ومخزونه وأسعاره. تحتاج حسابًا على [عربي بوت](https://arabybot.com/solutions/whatsapp)، منصة بوت واتساب يرد على العملاء ويأخذ طلباتهم بالعربية.

```{toctree}
:hidden:

tutorial
install
practice
```

```{toctree}
:hidden:
:caption: Guides

howto/whatsapp
howto/otp
howto/store
howto/webhooks
howto/errors
howto/testing
```

```{toctree}
:hidden:
:caption: Reference

reference/client
reference/codes
reference/webhooks
troubleshooting
changelog
```
