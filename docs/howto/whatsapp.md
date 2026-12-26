# WhatsApp messages

The examples use the [practice server](../practice.md):

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
```pycon
>>> from arabybot import ArabyBot
>>> client = ArabyBot(send_key="abk_practice", base_url="http://127.0.0.1:8090")
```

## Template or text?

`send_template` works at any time. `send_text` works only during the 24 hours after the customer last wrote to you. This is a rule of WhatsApp,
so it is the same with every provider. If you do not know when the customer wrote, use a template.

```pycon
>>> client.whatsapp.send_text(to="966501234567", text="We are open until 10 tonight.")["status"]
'accepted'
```

A text has up to 4,096 characters.

## Fill a template

`variables` is a list with a value for each place, in the order of their numbers. Everything is sent as text, so format numbers and dates yourself:

```pycon
>>> total = 1250
>>> sent = client.whatsapp.send_template(
...     to="966501234567",
...     template="order_shipped",
...     language="en",
...     variables=["Sara", f"1042 ({total:,} SAR)"],
... )
```

A template can have more parts:

`header`
: The link of the picture, video or document at the top, or the text of its variable.

`buttons`
: A list with the changing part of each button that has one, such as the end of a tracking link.

`language`
: Needed when the same name exists in several languages. Leave it out when there is only one.

The easiest way to find out what a template needs is to ask. The API returns an example with each one, ready to fill in, under `example`:

% skip: depends on your templates
```python
for template in client.whatsapp.templates()["templates"]:
    print(template["name"], template["example"])
```

If a value is missing, the message is refused before it goes to WhatsApp, with the code `BAD_VALUES`.

## Send from another number

An account can have several numbers. `me()` lists them, and `from_` chooses one. The underscore is there because `from` is a word of Python:

```pycon
>>> [number["number"] for number in client.whatsapp.me()["numbers"]]
['966500000000']
>>> sent = client.whatsapp.send_text(to="966501234567", text="Hello", from_="966500000000")
```

## Choose a good reference

The same `reference` is never sent twice. So put into it what makes a message unique, and nothing that changes from one try to the next:

| | |
| --- | --- |
| `order-1042-shipped` | Good: one message for this order and this news |
| `order-1042` | The next message about the same order would not leave |
| `order-1042-2027-01-10T10:00:03` | Every try has another time, so it protects from nothing |

It can have up to 100 characters.

## What became of it

```pycon
>>> client.whatsapp.message(sent["id"])["status"]
'sent'
```

| Status | Meaning |
| --- | --- |
| `queued` | It waits for its turn, because your number sends faster than WhatsApp allows. It leaves by itself |
| `accepted` | WhatsApp took it |
| `sent`, `delivered` | It left, and it reached the phone |
| `read` | It was opened. Customers can turn this off, so some messages stay at `delivered` |
| `failed` | It did not arrive. The reason from Meta is in `error` |

Do not ask in a tight loop. A minute after sending, and then again after an hour, answers most questions.
