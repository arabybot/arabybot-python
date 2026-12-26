# Webhook signatures for Caddy

A Caddy module that checks the signature of a webhook before the request reaches your application. It knows the webhooks of WhatsApp, Messenger, Instagram and every other Meta app, of GitHub, and of ArabyBot stores.

Anyone who learns the address of a webhook can send it messages that never existed. The signature is what tells them apart, but checking it needs the exact bytes of the body, and most frameworks have already parsed them by the time your code runs. Tools such as n8n or Node-RED often skip the check. With this module Caddy does it once, in front of all of them.

```caddyfile
example.com {
	webhook_verify /webhook/whatsapp* meta {
		secret       {env.META_APP_SECRET}
		verify_token {env.META_VERIFY_TOKEN}
	}
	reverse_proxy app:3000
}
```

| What arrives | What happens |
|---|---|
| The signature fits the body | Your application gets the request, with the header `X-Webhook-Verified: meta` |
| No signature, a wrong one, or a changed body | `401` |
| A body over the size limit | `413` |
| Meta's `GET` request that confirms the address | The module answers it when `verify_token` is right, with `403` when it is wrong |
| Another method, such as `PUT` | `405` |

## Install

Build Caddy with [xcaddy](https://github.com/caddyserver/xcaddy):

```
xcaddy build --with github.com/arabybot/caddy-webhook-verify
```

Or in Docker:

```dockerfile
FROM caddy:2-builder AS builder
RUN xcaddy build --with github.com/arabybot/caddy-webhook-verify

FROM caddy:2
COPY --from=builder /usr/bin/caddy /usr/bin/caddy
```

It needs Caddy 2.11.9 or newer.

## WhatsApp and other Meta apps

1. The key is the **App Secret** of your Meta app, under *App settings → Basic*. Choose the verify token yourself: any long random text.
2. Put both in the environment of Caddy, and reload it.
3. Save the address and the same verify token in the webhook settings of your Meta app. Meta sends a `GET` request, and the module answers it.

End the path with `*`, as in the example. Many applications answer `/webhook/whatsapp/` as well as `/webhook/whatsapp`, and only the paths of the matcher are checked.

How messages, statuses and the signature fit together is in [WhatsApp webhooks for developers](https://arabybot.com/guides/whatsapp-api-webhooks-developers?lang=en).

## GitHub

```caddyfile
ci.example.com {
	webhook_verify /hooks/github* github {
		secret {file./run/secrets/github_webhook}
	}
	reverse_proxy ci:8080
}
```

The key is the secret you typed next to the webhook on GitHub.

## Settings

| Subdirective | JSON | Default | |
|---|---|---|---|
| (after the matcher) | `provider` | `meta` | `meta`, `github` or `arabybot` |
| `secret <key...>` | `secrets` | | One or more keys. A signature made with any of them is right |
| `verify_token <token>` | `verify_token` | | Only for `meta`. Without it your application answers the confirmation request |
| `max_size <size>` | `max_size` | `3MiB`, for `github` `25MiB` | The largest body |
| `max_age <duration>` | `max_age` | `5m` | How old a request may be, for senders that sign the time (`arabybot`) |
| `report_only` | `report_only` | off | Refuses nothing, and writes to the log what would have been refused |

Keys and the token can be written as `{env.NAME}` or `{file./path}`. They are read when the configuration is loaded. If one is missing or empty, Caddy refuses the configuration and says which, so a forgotten key cannot leave the address open:

```
provision http.handlers.webhook_verify: secret 1: evaluated placeholder {env.META_APP_SECRET} is empty
```

The same in JSON, as one handler of a route:

```json
{
	"handler": "webhook_verify",
	"provider": "meta",
	"secrets": ["{env.META_APP_SECRET}"],
	"verify_token": "{env.META_VERIFY_TOKEN}"
}
```

`webhook_verify` runs before `basic_auth` and after the rewrites. In a `route` block it runs where you write it.

## A webhook that is already in use

Add `report_only`, reload, and watch the log for a day:

```json
{"logger":"http.handlers.webhook_verify","msg":"webhook refused","reason":"the signature is wrong","method":"POST","path":"/webhook/whatsapp","client_ip":"127.0.0.1","report_only":true}
```

When only strangers appear there, remove the line.

To change a key without losing messages, write both: `secret {env.NEW_SECRET} {env.OLD_SECRET}`. Remove the old one when the sender uses the new one.

## Good to know

- A `X-Webhook-Verified` header that comes from outside is removed on the paths this module handles. On other paths nobody removes it, so read it only in the code behind those paths.
- A handler that changes the body must come after this one.
- The module checks who sent a message, not whether you saw it before. Meta sends a message again when your application does not answer with `200` in time: keep the message id to avoid working twice.
- [`http.handlers.hmac`](https://github.com/abiosoft/caddy-hmac) computes the HMAC of a body and leaves the comparison to a matcher of yours. It suits senders that this module does not know. Here the comparison takes constant time and is done for you, together with the size, the age and Meta's confirmation.

## Licence

MIT. Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. The module needs no ArabyBot account, and is not made by Meta, GitHub or the Caddy project.
