# Orders, stock and prices

For a program that connects an ArabyBot store with something else: an accounting system, a warehouse, a delivery company. The examples use the
[practice server](../practice.md):

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
```pycon
>>> from arabybot import ArabyBot, ArabyBotError
>>> client = ArabyBot(store_key="abst_practice", base_url="http://127.0.0.1:8090")
>>> client.store.info()["name"]
'My shop'
```

A key with read access is enough for reading. Everything on this page that changes something needs a key with write access.

## Read orders

`each_order` goes through all pages for you:

```pycon
>>> for order in client.store.each_order():
...     print(order["number"], order["status"], order["total"], order["currency"])
1042 confirmed 170.0 EGP
1041 new 290.0 EGP
1040 delivered 410.0 EGP
>>> [order["number"] for order in client.store.each_order(status="new")]
['1041']
```

To fetch only what is new, keep the time of your last run and pass it as `since`, such as `since="2027-01-10"`. An order can come twice at the edge, so
save orders under their `number`, and a second time changes nothing. If you want each order the moment it is made, use
[webhooks](webhooks.md).

## Move an order on

```pycon
>>> order = client.store.update_order_status("1042", "shipped", note="Handed to the courier")["order"]
>>> order["status"]
'shipped'
>>> order = client.store.add_tracking(
...     "1042", carrier="Aramex", tracking_number="3456789012", url="https://track.example.com/3456789012"
... )["order"]
```

The store sends the customer the same messages as when somebody presses the button in the dashboard.

An order cannot jump to any status. These are the moves:

```{order-statuses}
new: confirmed, cancelled
confirmed: preparing, shipped, cancelled
preparing: shipped, cancelled
shipped: delivered, returned
delivered: returned
returned:
cancelled: new
```

Any other move is refused with `transition_not_allowed`:

```pycon
>>> try:
...     client.store.update_order_status("1041", "delivered")
... except ArabyBotError as error:
...     print(error.status, error.code)
409 transition_not_allowed
```

Sending the status that the order already has changes nothing and is not an error, so a program can safely repeat its last step.

## Stock

Set the number, or change it by a difference:

```pycon
>>> client.store.update_stock(89, stock=35)["product"]["stock"]
35
>>> client.store.update_stock(89, delta=-2)["product"]["stock"]
33
```

Use `stock` when your warehouse is the place that knows the truth, and `delta` when both sides sell.

A product with sizes or colours has its stock in the variants. Look up the id of the variant:

```pycon
>>> shirt = next(product for product in client.store.each_product() if product["id"] == 88)
>>> [(variant["id"], variant["option1"], variant["stock"]) for variant in shirt["variants"]]
[(301, 'M', 6), (302, 'L', 8)]
>>> client.store.update_stock(88, stock=10, variant_id=301)["product"]["stock"]
18
```

## Prices

```pycon
>>> product = client.store.update_price(89, 99, compare_at_price=120)["product"]
>>> product["price"], product["compare_at_price"]
(99, 120)
```

`compare_at_price` is the price before the discount, and is kept only when it is higher than the price. `compare_at_price=None` takes it away again, and
leaving the argument out does not touch it.

## Take the stock from a file

A warehouse often gives you a CSV file. This program sends only what changed:

```{code-block} text
:caption: stock.csv

sku,stock
CB,33
LS-M,4
LS-L,8
```

```{code-block} python
:caption: stock.py

import csv
import os
import sys

from arabybot import ArabyBot

client = ArabyBot(base_url=os.environ.get("ARABYBOT_URL") or "https://app.arabybot.com")

# Where each SKU is, and how many the store has: {"LS-M": (88, 301, 10)}
known = {}
for product in client.store.each_product():
    known[product["sku"]] = (product["id"], None, product["stock"])
    for variant in product["variants"]:
        known[variant["sku"]] = (product["id"], variant["id"], variant["stock"])

for row in csv.DictReader(open(sys.argv[1], newline="")):
    product_id, variant_id, now = known.get(row["sku"], (None, None, None))
    if product_id is None:
        print(row["sku"], "is not in the store")
    elif int(row["stock"]) != now:
        client.store.update_stock(product_id, stock=int(row["stock"]), variant_id=variant_id)
        print(row["sku"], now, "->", row["stock"])
```

% env: ARABYBOT_URL=http://127.0.0.1:8090
% env: ARABYBOT_STORE_KEY=abst_practice
```console
$ python stock.py stock.csv
LS-M 10 -> 4
```

The store API allows 120 requests a minute. When a long file reaches the limit, the client waits as long as the API asks and goes on, up to a
minute at a time.
