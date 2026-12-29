# Webhook functions

How to use them in Flask, Django and FastAPI is in [Receive webhooks](../howto/webhooks.md).

```{eval-rst}
.. autofunction:: arabybot.verify_store_webhook
.. autofunction:: arabybot.verify_otp_webhook
```

`body` has to be the raw body. `headers` can be the header object of any framework, or a dictionary. Upper and lower case make no difference. If your
framework gives you something else, pass the two values as `signature` and `timestamp`.

## What a store sends

| Header | |
| --- | --- |
| `X-ArabyBot-Event` | `order.created` or `order.updated` |
| `X-ArabyBot-Delivery` | The number of this delivery. A repeated one has the same number |
| `X-ArabyBot-Timestamp` | When it was sent, in seconds since 1970 |
| `X-ArabyBot-Signature` | `sha256=` and the HMAC-SHA256 of the timestamp, a dot and the body |

The body has `event`, `store_id`, `sent_at` and `order`, in [the shape of an order](client.md#the-shape-of-an-order).
