# Install and keys

```shell
pip install arabybot
```

Python 3.8 or newer. The package has no dependencies, and carries its types with it for editors and type checkers.

## Which key does what

| You want to | Key | Argument | Environment variable |
| --- | --- | --- | --- |
| Send WhatsApp messages | `abk_...` from *Developer tools* in the dashboard | `send_key` | `ARABYBOT_SEND_KEY` |
| Send verification codes | `ab_otp_...` from the page of your OTP app | `otp_public_key` | `ARABYBOT_OTP_PUBLIC_KEY` |
| and sign those requests | `sk_otp_...` from the same page | `otp_secret` | `ARABYBOT_OTP_SECRET` |
| Read or change a store | `abst_...` from the store's settings | `store_key` | `ARABYBOT_STORE_KEY` |

You need only the keys of the parts you use. Without its key, a part raises an error with the code `NO_KEY` before anything is sent:

% env: ARABYBOT_SEND_KEY=
```pycon
>>> from arabybot import ArabyBot
>>> ArabyBot().whatsapp.me()
Traceback (most recent call last):
  ...
arabybot.errors.ArabyBotError: No WhatsApp send key: pass send_key (abk_…) or set ARABYBOT_SEND_KEY.
```

## Where to keep them

- On your server, in the environment or in the place your host has for secrets. Not in the code, and not in a repository.
- Never in a mobile app or in a page that a browser loads. Whoever has the key can send in your name.
- A store key can be made for reading only. Use that one for reports.

A program that works for several accounts makes one client for each:

```pycon
>>> clients = {name: ArabyBot(send_key=key) for name, key in {"riyadh": "abk_one", "cairo": "abk_two"}.items()}
```
A client keeps no connection open and has no state of its own, so one of them can serve all threads of a web server.

## asyncio

The client waits for each answer. In asynchronous code, run it in a thread:

% skip: needs a running loop
```python
sent = await asyncio.to_thread(client.whatsapp.send_text, to="966501234567", text="On its way.")
```
