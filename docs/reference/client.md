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

| Field | |
| --- | --- |
| `id`, `number` | `number` is what the customer sees, and what the methods take |
| `status`, `cancel_reason` | |
| `payment_method`, `payment_status`, `currency` | |
| `subtotal`, `discount`, `shipping`, `fee`, `vat`, `total`, `refunded` | Numbers in the store's currency |
| `coupon`, `note`, `tags` | |
| `customer` | `name` and `phone` |
| `shipping_address` | `country`, `region`, `city`, `address`, `pickup` |
| `gift`, `delivery_slot` | |
| `tracking` | `carrier`, `number`, `url` |
| `source` | `utm_source`, `utm_campaign`, `ref` |
| `items` | A list with `product_id`, `variant_id`, `name`, `variant`, `sku`, `qty`, `returned_qty`, `unit_price`, `line_total`, `uploads` |
| `created_at`, `confirmed_at`, `shipped_at`, `delivered_at` | |

## The shape of a product

`id`, `name`, `sku`, `price`, `price_on_request`, `compare_at_price`, `track_stock`, `stock`, `visible`, `url`, `image_url`, and `variants`. A variant has
`id`, `sku`, `option1`, `option2`, `price`, `stock` and `visible`. Its `price` is `None` when it costs the same as the product.
