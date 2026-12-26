# Errors and trying again

Everything that goes wrong is one exception, `ArabyBotError`. That is a refusal of the API, no answer at all, a missing key, and a webhook that is not
real.

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
```pycon
>>> from arabybot import ArabyBot, ArabyBotError
>>> client = ArabyBot(send_key="abk_practice", base_url="http://127.0.0.1:8090")
>>> try:
...     client.whatsapp.send_template(to="966501234567", template="order_shiped")
... except ArabyBotError as error:
...     problem = error
>>> problem.status, problem.code
(404, 'TEMPLATE_NOT_FOUND')
>>> problem.message
'No template with this name on the number.'
```

Decide with `code`, show or log `message`, and look into `body` for the full answer. The codes are on [a page of their own](../reference/codes.md).

## What the client does by itself

| What happened | What the client does |
| --- | --- |
| Too many requests (`429`), and the wait is 60 seconds or less | It waits as long as the API asks, and tries again |
| No answer, or `502`, `503`, `504`, when reading | It tries again after half a second, then after one second |
| The same when sending a message with a `reference` | The same, because the API sends one reference only once |
| The same when sending without a `reference`, or changing an order | Nothing. You get the error, because nobody knows whether it was done |
| A limit on verification codes | Nothing. You get the error with `retry_after`, because a person is waiting |

It tries at most two more times. These numbers can be changed:

```pycon
>>> patient = ArabyBot(send_key="abk_practice", timeout=15, max_retries=4, max_retry_wait=120)
>>> strict = ArabyBot(send_key="abk_practice", max_retries=0)
```

In a web request, where a visitor waits, use small numbers. In a nightly job, large ones.

## What is left to you

Three groups are worth telling apart:

```{code-block} python
:caption: send_all.py

import os

from arabybot import ArabyBot, ArabyBotError

client = ArabyBot(send_key="abk_practice", base_url=os.environ.get("ARABYBOT_URL") or "https://app.arabybot.com", max_retries=1)

TRY_LATER = {"TIMEOUT", "NETWORK", "BAD_RESPONSE", "TRY_AGAIN", "SERVER"}
THIS_ONE_IS_WRONG = {"BAD_PHONE", "BAD_VALUES", "OPTED_OUT", "META_REFUSED"}

waiting = [("1050", "Sara", "966501234567"), ("1051", "Omar", "12"), ("1052", "Mona", "966501234569")]

for order, name, phone in waiting:
    try:
        sent = client.whatsapp.send_template(
            to=phone, template="order_shipped", variables=[name, order], reference=f"order-{order}-shipped"
        )
        print(order, sent["status"])
    except ArabyBotError as error:
        if error.code in THIS_ONE_IS_WRONG:
            print(order, "skipped:", error.message)
        elif error.code in TRY_LATER or error.status == 429:
            print(order, "stays in the list")
        else:
            raise  # a wrong key or an expired plan stops everything, so somebody has to look
```

% env: ARABYBOT_URL=http://127.0.0.1:8090
```console
$ python send_all.py
1050 accepted
1051 skipped: The recipient number is not valid; write it with the country code.
1052 accepted
```

Because every message has a `reference`, the whole program can run again after any failure, and nobody gets a message twice.

When the server cannot be reached:

```console
$ ARABYBOT_URL=http://127.0.0.1:9 python send_all.py
1050 stays in the list
1051 stays in the list
1052 stays in the list
```

## In your logs

`repr(error)` has everything in one line, without keys and phone numbers:

```pycon
>>> problem
ArabyBotError(code='TEMPLATE_NOT_FOUND', status=404, message='No template with this name on the number.')
```
