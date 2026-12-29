# The client

```{eval-rst}
.. autoclass:: arabybot.ArabyBot

.. py:currentmodule:: arabybot.resources
```

Every method returns the answer of the API as a dictionary, or raises [`ArabyBotError`](codes.md).

## `client.whatsapp`

```{eval-rst}
.. autoclass:: WhatsApp()
   :members:
```

## `client.otp`

```{eval-rst}
.. autoclass:: Otp()
   :members:
```

## `client.store`

```{eval-rst}
.. autoclass:: Store()
   :members:
   :exclude-members: ORDER_STATUSES

.. py:data:: arabybot.ORDER_STATUSES

   The seven statuses of an order, as a tuple. What each one can become is in :doc:`/howto/store`.
```

## The shape of an order

`client.store.order(number)["order"]`, each order of `each_order()` and `event["order"]` in a webhook are the same:

| Field | What it holds |
| --- | --- |
| `id`, `number` | `number` is what the customer sees, and what the methods take |
| `status`, `cancel_reason` | One of the seven statuses, and why it was cancelled |
| `payment_method`, `payment_status`, `currency` | Such as `cod` for cash on delivery, and `EGP` |
| `subtotal`, `discount`, `shipping`, `fee`, `vat`, `total`, `refunded` | Numbers in the store's currency |
| `coupon`, `note`, `tags` | `None` when there are none |
| `customer` | `name` and `phone` |
| `shipping_address` | `country`, `region`, `city`, `address`, `pickup` |
| `gift`, `delivery_slot` | `None` when the customer chose neither |
| `tracking` | `carrier`, `number`, `url` |
| `source` | `utm_source`, `utm_campaign`, `ref` |
| `items` | A list with `product_id`, `variant_id`, `name`, `variant`, `sku`, `qty`, `returned_qty`, `unit_price`, `line_total`, `uploads` |
| `created_at`, `confirmed_at`, `shipped_at`, `delivered_at` | Such as `2026-11-16 18:04:10`, or `None` when it has not happened |

## The shape of a product

`id`, `name`, `sku`, `price`, `price_on_request`, `compare_at_price`, `track_stock`, `stock`, `visible`, `url`, `image_url`, and `variants`. A variant has
`id`, `sku`, `option1`, `option2`, `price`, `stock` and `visible`. Its `price` is `None` when it costs the same as the product.
