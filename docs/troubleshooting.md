# Troubleshooting

## `NO_KEY`, and the key is in the environment

The variable is not in the environment of this process. A web server or a cron job does not read the file where you wrote `export`. Print
`os.environ.get("ARABYBOT_SEND_KEY", "")[:4]` at the start of the program: it has to show `abk_`.

## `TEMPLATE_NOT_FOUND`, and the template is there

- The name is the one in WhatsApp, in small letters with underscores, and not the title in the dashboard. `client.whatsapp.templates()` lists the
  names.
- `language` has to be the one of the template. `en` and `en_US` are different.
- With several numbers, each can have its own templates. Give the right one in `from_`.

## The message is `accepted`, and nothing arrives

`accepted` is only the first step. Ask for the message again after a minute. If it is `failed`, the reason from Meta is in `error`:

% skip: a fragment
```python
message = client.whatsapp.message(sent["id"])
print(message["status"], message.get("error"))
```

If it stays at `sent`, the phone is off or has no connection.

## A text is refused, and a template arrives

More than 24 hours have passed since the customer last wrote. See [Template or text?](howto/whatsapp.md#template-or-text).

## A webhook always gives `BAD_SIGNATURE`

- The body was changed before the check. Pass `request.get_data()`, `request.body` or `await request.body()`, and never `request.json`.
- The secret belongs to another address. Each address has its own.
- A proxy removed the headers. Print `dict(request.headers)`.

## A webhook gives `STALE_TIMESTAMP`

The clock of your server is wrong by more than five minutes, or an old request was replayed. Check the clock before you raise `tolerance`.

## `NETWORK` with `CERTIFICATE_VERIFY_FAILED`

Python does not find the certificates of your system. On macOS with Python from python.org, run *Install Certificates.command* in its folder. Behind a
company proxy that reads HTTPS, set `SSL_CERT_FILE` to the certificate of your company.

## Something else

Please [open an issue](https://github.com/arabybot/arabybot-python/issues) with `repr(error)`, the version of Python and what you called. Leave out keys
and phone numbers.
