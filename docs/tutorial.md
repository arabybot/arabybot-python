# Tutorial: tell customers that their order was shipped

You will write a command that sends a WhatsApp message for an order, never sends it twice, and shows whether it was read. It takes about ten
minutes. You need Python 3.8 or newer and a terminal, and no account: a practice server on your computer plays the part of ArabyBot.

On Windows, write `py` where this page says `python`.

## 1. Install

In an empty folder:

% fresh
```shell
python -m venv .venv
source .venv/bin/activate    # on Windows: .venv\Scripts\activate
pip install arabybot
```

% run: python -m pip install -q $SOURCE
## 2. Start the practice server

Download {download}`practice.py <examples/practice.py>` into the folder, and start it in a second terminal. Leave it running.

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
% skip: started above
```shell
python practice.py
```

It answers like ArabyBot and sends nothing. [What it can do](practice.md) is on a page of its own.

## 3. Look at the template

A business can only begin a WhatsApp conversation with a template that Meta has approved. Open Python with `python` and ask which templates there
are:

```pycon
>>> from arabybot import ArabyBot
>>> client = ArabyBot(send_key="abk_practice", base_url="http://127.0.0.1:8090")
>>> for template in client.whatsapp.templates()["templates"]:
...     print(template["name"], template["language"], template["status"])
...     print(template["body"])
order_shipped en APPROVED
Hello {{1}}, your order {{2}} is on its way.
```

`{{1}}` and `{{2}}` are the places for your values: a name and an order number.

## 4. Send one

```pycon
>>> sent = client.whatsapp.send_template(
...     to="966501234567", template="order_shipped", language="en", variables=["Sara", "1042"]
... )
>>> sent["id"], sent["status"]
(512, 'accepted')
```

The number is written with its country code and without `+` or zeros in front. `accepted` means that WhatsApp took the message. What happened
after that, you ask with the id:

```pycon
>>> client.whatsapp.message(sent["id"])["status"]
'sent'
>>> client.whatsapp.message(sent["id"])["status"]
'delivered'
```

Look at the second terminal: every request is there, with what was sent.

## 5. Never twice

Programs stop in the middle, and people press a button again. Give each message a name of your own, a `reference`:

```pycon
>>> def tell(order, name, phone):
...     return client.whatsapp.send_template(
...         to=phone, template="order_shipped", language="en", variables=[name, order],
...         reference=f"order-{order}-shipped",
...     )
>>> tell("1043", "Omar", "966501234568")["duplicate"]
False
>>> tell("1043", "Omar", "966501234568")["duplicate"]
True
```

The second call sent nothing. It returned the first message. Leave Python with `exit()`.

## 6. The program

Save this as `shipped.py`:

```{code-block} python
:caption: shipped.py

"""python shipped.py <order number> <name> <phone>"""

import os
import sys

from arabybot import ArabyBot, ArabyBotError

# Without ARABYBOT_URL it talks to the real API.
client = ArabyBot(base_url=os.environ.get("ARABYBOT_URL") or "https://app.arabybot.com")


def main(order, name, phone):
    try:
        sent = client.whatsapp.send_template(
            to=phone,
            template="order_shipped",
            language="en",
            variables=[name, order],
            reference=f"order-{order}-shipped",
        )
    except ArabyBotError as error:
        sys.exit(f"Order {order}: {error.message} ({error.code})")
    print(f"Order {order}: {'was sent before' if sent['duplicate'] else 'sent'}, message {sent['id']}")


main(*sys.argv[1:])
```

There is no key in the file. The client reads it from the environment:

% env: ARABYBOT_URL=http://127.0.0.1:8090
% env: ARABYBOT_SEND_KEY=abk_practice
% skip: set above
```shell
export ARABYBOT_URL=http://127.0.0.1:8090
export ARABYBOT_SEND_KEY=abk_practice
```

On Windows, in PowerShell, that is `$env:ARABYBOT_URL = "http://127.0.0.1:8090"`, and the same for the key. Then:

```console
$ python shipped.py 1044 Mona 966501234569
Order 1044: sent, message 514
$ python shipped.py 1044 Mona 966501234569
Order 1044: was sent before, message 514
$ python shipped.py 1045 Ali 0501234567x
Order 1045: The recipient number is not valid; write it with the country code. (BAD_PHONE)
```

## 7. For real

1. In the ArabyBot dashboard, connect your WhatsApp number, and wait until your template is approved.
2. Make a key under *Developer tools*. It begins with `abk_` and is shown once.
3. Take `ARABYBOT_URL` out of the environment, and put your key into `ARABYBOT_SEND_KEY`.
4. Send the first message to your own phone.

From here:

- [More about messages](howto/whatsapp.md): pictures, buttons, and texts inside the 24 hours.
- [Errors and trying again](howto/errors.md): what the client does by itself, and what is left to you.
- [Webhooks](howto/webhooks.md): start this program the moment an order changes.
