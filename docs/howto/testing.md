# Test your program

No test should send a real message. There are two ways to prevent it.

## A client that only writes down

The client takes any function in place of its HTTP connection. It gets the method, the address, the headers, the body and the timeout, and returns the
status, the headers and the body. That is enough to see what your program would send:

```{code-block} python
:caption: test_shipped.py

import json
import unittest

from arabybot import ArabyBot, ArabyBotError


def tell(client, order):
    """The code we test."""
    return client.whatsapp.send_template(
        to=order["phone"], template="order_shipped", variables=[order["name"], order["number"]],
        reference=f"order-{order['number']}-shipped",
    )


class FakeApi:
    def __init__(self, http_status=200, /, **answer):
        self.answer = http_status, {}, json.dumps(answer).encode()
        self.requests = []

    def __call__(self, method, url, headers, body, timeout):
        self.requests.append((method, url, json.loads(body or b"null")))
        return self.answer


class TellTest(unittest.TestCase):
    order = {"number": "1042", "name": "Sara", "phone": "966501234567"}

    def test_what_is_sent(self):
        api = FakeApi(success=True, id=1, status="accepted", duplicate=False)
        tell(ArabyBot(send_key="abk_test", http=api), self.order)
        [(method, url, body)] = api.requests
        self.assertEqual(url, "https://app.arabybot.com/api/v1/messages/template")
        self.assertEqual(body["variables"], ["Sara", "1042"])
        self.assertEqual(body["reference"], "order-1042-shipped")

    def test_a_refusal(self):
        api = FakeApi(409, success=False, error_code="OPTED_OUT", message_en="The customer turned off marketing messages.")
        with self.assertRaises(ArabyBotError) as caught:
            tell(ArabyBot(send_key="abk_test", http=api), self.order)
        self.assertEqual(caught.exception.code, "OPTED_OUT")
```

```console
$ python -m unittest
..
----------------------------------------------------------------------
Ran 2 tests in ...s

OK
```

To test what happens when nobody answers, raise `arabybot.TransportError("no network")` in the function. The client then waits and tries again, so pass
`sleep=lambda seconds: None` as well to keep the test quick.

## A server that answers

For a test of the whole program, or to click through it, start the [practice server](../practice.md) and set `base_url`. It keeps orders and
messages in memory, so what you change is there when you read it again.

If you keep the address in an environment variable, as the [tutorial](../tutorial.md) does, the program itself does not change between practice and
the real thing. Make sure that the real key is not in the environment of your tests.
