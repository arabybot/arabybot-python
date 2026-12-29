# Verification codes

ArabyBot makes the code, sends it over WhatsApp, and checks it. Your program never sees the code, and does not need to store it.

The examples use the [practice server](../practice.md), where every code is `482913`:

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
```pycon
>>> from arabybot import ArabyBot, ArabyBotError
>>> client = ArabyBot(otp_public_key="ab_otp_practice", otp_secret="sk_otp_practice", base_url="http://127.0.0.1:8090")
```

## Send, then check

```pycon
>>> request_id = client.otp.send(phone="966501234567", lang="en")["request_id"]
>>> client.otp.verify(request_id, "482913")["phone"]
'966501234567'
```

Keep `request_id` on your server between the two steps, in the session for example. The phone number you may trust is the one in the answer of
`verify`, not one that comes with the form.

## When the code is wrong

Every refusal is an `ArabyBotError`, and its `code` says which:

```pycon
>>> def check(request_id, typed):
...     try:
...         client.otp.verify(request_id, typed)
...     except ArabyBotError as error:
...         if error.code == "invalid_code":
...             return f"Wrong code. Tries left: {error.attempts_remaining}"
...         if error.code in ("expired", "too_many_attempts", "not_found"):
...             return "Ask for a new code."
...         raise  # a wrong key or no network is not the visitor's fault
...     return "Welcome"
>>> request_id = client.otp.send(phone="966501234567")["request_id"]
>>> check(request_id, "000000")
'Wrong code. Tries left: 2'
>>> check(request_id, "482913")
'Welcome'
```

## Send it again

`resend` sends a new code for the same request. Too soon, it is refused with the seconds to wait. The client does not wait by itself here, because
a person is looking at the page:

```pycon
>>> try:
...     client.otp.resend(request_id)
... except ArabyBotError as error:
...     print(error.code, error.retry_after)
cooldown 42
```

Show a countdown with that number, and turn the button on when it ends. Every code that is sent is a paid WhatsApp message.

## In a web form

Two views are enough. This is a small Flask application:

```{code-block} python
:caption: signup.py

import os

from arabybot import ArabyBot, ArabyBotError
from flask import Flask, request, session

app = Flask(__name__)
app.secret_key = os.environ["SECRET_KEY"]
client = ArabyBot(base_url=os.environ.get("ARABYBOT_URL") or "https://app.arabybot.com")


@app.post("/code")
def send_code():
    try:
        session["request_id"] = client.otp.send(phone=request.form["phone"])["request_id"]
    except ArabyBotError as error:
        if error.code == "invalid_phone":
            return "This is not a phone number.\n", 422
        if error.retry_after:
            return f"Please wait {error.retry_after} seconds.\n", 429
        raise
    return "The code is on its way.\n"


@app.post("/check")
def check_code():
    try:
        phone = client.otp.verify(session.get("request_id", ""), request.form["code"])["phone"]
    except ArabyBotError as error:
        if error.status in (404, 410, 429) or error.code == "MISSING_PARAMETER":
            return "Ask for a new code.\n", 410
        if error.code == "invalid_code":
            return f"Wrong code. Tries left: {error.attempts_remaining}\n", 401
        raise
    session.pop("request_id")
    session["phone"] = phone  # proved
    return f"Welcome, {phone}\n"
```

% env: SECRET_KEY=practice
% env: ARABYBOT_URL=http://127.0.0.1:8090
% env: ARABYBOT_OTP_PUBLIC_KEY=ab_otp_practice
% env: ARABYBOT_OTP_SECRET=sk_otp_practice
% start: flask --app signup run --port 5000
```console
$ curl -s -c cookies -d phone=966501234567 http://127.0.0.1:5000/code
The code is on its way.
$ curl -s -b cookies -d code=111111 http://127.0.0.1:5000/check
Wrong code. Tries left: 2
$ curl -s -b cookies -d code=482913 http://127.0.0.1:5000/check
Welcome, 966501234567
```

Limit how often one visitor can ask for codes, for example with a captcha before the first one. Otherwise a bot can spend your balance on codes to
numbers of its choice.

## Signed requests

With `otp_secret`, the client signs each request. Then turn on *Sign requests* on the page of your OTP app, and requests without a signature are
refused, even if somebody finds the public key.

## The same in other languages

The calls of this page are plain HTTPS requests, so any language can make them. The
[WhatsApp OTP API](https://arabybot.com/guides/whatsapp-otp-api?lang=en) guide has every field, limit and refusal, with PHP, Node.js and
Python side by side. Whole logins, with their pages, are ready for [Laravel](https://arabybot.com/integrations/laravel?lang=en),
[Supabase](https://arabybot.com/integrations/supabase?lang=en), [Better Auth](https://arabybot.com/integrations/better-auth?lang=en) and
[Firebase](https://arabybot.com/integrations/firebase?lang=en).
