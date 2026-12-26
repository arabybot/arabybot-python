# The practice server

A file of about 150 lines that answers like ArabyBot's API. It sends nothing, needs no account, and forgets everything when it stops. Use it to
learn, and to try your program before it talks to real customers.

Download {download}`practice.py <examples/practice.py>` and start it in a terminal of its own:

% run: cp $TRY/../docs/examples/practice.py .
% start: python practice.py
% skip: started above
```shell
python practice.py
```

Then give the client its address, and any keys that begin like the real ones:

```pycon
>>> from arabybot import ArabyBot
>>> client = ArabyBot(
...     base_url="http://127.0.0.1:8090",
...     send_key="abk_practice",
...     store_key="abst_practice",
...     otp_public_key="ab_otp_practice",
...     otp_secret="sk_otp_practice",
... )
>>> client.whatsapp.me()["numbers"]
[{'number': '966500000000', 'name': 'My shop', 'default': True}]
```

What it knows:

| Part | Contents |
| --- | --- |
| WhatsApp | One approved template, `order_shipped`, with two variables. A message goes one step further each time you ask for its status |
| Verification codes | Every code is `482913`, with three tries. A new code for the same request is refused for being too soon |
| Store | The orders `1040`, `1041` and `1042`, a shirt in two sizes (`88`) and a bag (`89`) |

The terminal prints every request, so you can see what your program sent.

## What it does not do

It checks much less than the real API, and it is only for your own computer. A program that works here can still be refused later, for example
because a template is not approved yet. [The error codes](reference/codes.md) list what the real API can answer.

When you are ready, take `base_url` out and use your real keys. Nothing else changes.
