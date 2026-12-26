# Receive webhooks

A store can tell your program about each order the moment it is made or changed. You add an `https` address in the store's settings, choose the events
`order.created` and `order.updated`, and get a secret for it. ArabyBot then sends a `POST` request to that address.

Anyone who learns the address can send something there too. The signature shows which requests are real, and `verify_store_webhook` checks it.

## Flask

```{code-block} python
:caption: orders_flask.py

import os

from arabybot import ArabyBotError, verify_store_webhook
from flask import Flask, request

app = Flask(__name__)


@app.post("/arabybot/orders")
def orders():
    try:
        event = verify_store_webhook(request.get_data(), os.environ["ARABYBOT_WEBHOOK_SECRET"], request.headers)
    except ArabyBotError as error:
        return error.message + "\n", 401
    print(event["event"], event["order"]["number"], event["order"]["status"], flush=True)
    return "Thank you\n"
```

The signature covers the exact bytes of the body, so pass the raw body and not JSON that was read and written again.

% run: pip install -q flask django fastapi uvicorn
% env: ARABYBOT_WEBHOOK_SECRET=whsec_practice
% skip: set above
```shell
export ARABYBOT_WEBHOOK_SECRET=whsec_practice
flask --app orders_flask run --port 5000
```

% start: flask --app orders_flask run --port 5000
## Try it before a real order comes

This script signs a request the way ArabyBot does, and sends it to your computer:

```{code-block} python
:caption: send_order.py

"""python send_order.py <address>"""

import hashlib
import hmac
import json
import os
import sys
import time
import urllib.request

secret = os.environ["ARABYBOT_WEBHOOK_SECRET"]
body = json.dumps({"event": "order.created", "order": {"number": "1042", "status": "new", "total": 530.0}}).encode()
now = str(int(time.time()))
signature = hmac.new(secret.encode(), now.encode() + b"." + body, hashlib.sha256).hexdigest()
headers = {
    "Content-Type": "application/json",
    "X-ArabyBot-Event": "order.created",
    "X-ArabyBot-Delivery": "1",
    "X-ArabyBot-Timestamp": now,
    "X-ArabyBot-Signature": "sha256=" + signature,
}
with urllib.request.urlopen(urllib.request.Request(sys.argv[1], body, headers)) as answer:
    print(answer.status, answer.read().decode().strip())
```

```console
$ python send_order.py http://127.0.0.1:5000/arabybot/orders
200 Thank you
$ curl -s -d '{"event": "order.created"}' http://127.0.0.1:5000/arabybot/orders
X-ArabyBot-Signature or X-ArabyBot-Timestamp is missing.
```

The second request has no signature, and your code never saw an order.

## Django

```{code-block} python
:caption: orders_django.py

import os

from arabybot import ArabyBotError, verify_store_webhook
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST


@csrf_exempt  # the signature takes its place
@require_POST
def orders(request):
    try:
        event = verify_store_webhook(request.body, os.environ["ARABYBOT_WEBHOOK_SECRET"], request.headers)
    except ArabyBotError as error:
        return HttpResponse(error.message, status=401)
    print(event["event"], event["order"]["number"], flush=True)
    return HttpResponse("Thank you")
```

% run: python $TRY/django_run.py
% start: python $TRY/django_run.py serve
% run: python send_order.py http://127.0.0.1:8001/arabybot/orders | grep "200 Thank you"
## FastAPI

```{code-block} python
:caption: orders_fastapi.py

import os

from arabybot import ArabyBotError, verify_store_webhook
from fastapi import FastAPI, HTTPException, Request

app = FastAPI()


@app.post("/arabybot/orders")
async def orders(request: Request):
    try:
        event = verify_store_webhook(await request.body(), os.environ["ARABYBOT_WEBHOOK_SECRET"], request.headers)
    except ArabyBotError as error:
        raise HTTPException(401, error.message)
    print(event["event"], event["order"]["number"], flush=True)
    return "Thank you"
```

% start: uvicorn orders_fastapi:app --port 8002
% run: python send_order.py http://127.0.0.1:8002/arabybot/orders | grep "200"
% run: test "$(curl -s -o /dev/null -w '%{http_code}' -d '{}' http://127.0.0.1:8002/arabybot/orders)" = 401
% run: test "$(curl -s -o /dev/null -w '%{http_code}' -d '{}' http://127.0.0.1:8001/arabybot/orders)" = 401
## Answer quickly, and only once

- Answer with `200` within a few seconds, and do slow work after that, in a queue or a background job. When there is no success, ArabyBot sends the
  same request again: five times, after one minute at first and after six hours at last.
- The header `X-ArabyBot-Delivery` is the same each time a request is repeated. Save it, and skip a request whose number you already know.
- Two events can arrive in the wrong order. `event["order"]` is the whole order as it was when the event was sent, so compare `event["sent_at"]`
  with the last one you saved, or fetch the order again with `client.store.order(number)`.

## Verification codes

An OTP app can send the event `otp.verified` to its own webhook address. It is signed with the secret of the app and without a time, so it has a
function of its own:

% skip: a fragment
```python
from arabybot import verify_otp_webhook

event = verify_otp_webhook(request.get_data(), os.environ["ARABYBOT_OTP_SECRET"], request.headers)
```
