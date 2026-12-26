# Domain expiry for Directus Flows

[![Tests](https://github.com/arabyhost/directus-extension-domain-expiry/actions/workflows/tests.yml/badge.svg)](https://github.com/arabyhost/directus-extension-domain-expiry/actions/workflows/tests.yml)

A step for [Directus](https://directus.com) Flows that reads when domain names expire and says which ones need a look. The date comes from the domain's own registry, not from what somebody once typed. No account and no key.

![A Flow that reads a collection of domains every morning and sends an email when one expires soon](https://raw.githubusercontent.com/arabyhost/directus-extension-domain-expiry/main/docs/flow.png)

- **The expiry date, the days left and the registrar**, for one domain or for a whole collection.
- **Trouble too:** a domain on hold, one that was deleted and can still be restored, one about to be deleted, one that is no longer registered.
- **A message ready to send** by email or chat, in English or Arabic, with the nearest date first.
- **Any way of writing a name:** `https://www.example.com/shop` is read as `example.com`, and names such as `مثال.شبكة` work.
- **Sandboxed:** it can only open web pages to read them. It cannot read your database or write anything.
- The options are in English, and in Arabic when the Data Studio is in Arabic.

## Requirements

Directus 10.10.7 or newer, self-hosted or in the cloud, on a server that may open HTTPS connections. Every change is tested on a running Directus 10, 11 and 12.

## Install

In the Data Studio, open **Settings → Marketplace**, search for **domain expiry** and press **Install Extension**.

Or add it to your own Directus image with `npm install directus-extension-domain-expiry`, as in [Directus's guide](https://directus.com/docs/self-hosting/including-extensions).

## Example: an email before a domain expires

This is the flow in the picture. The collection `domains` has a field `domain` with the name.

| Step | Operation | Options |
| --- | --- | --- |
| Trigger | Schedule (CRON) | `0 7 * * *` |
| `domains` | Read Data | `domains`, query `{ "limit": -1 }` |
| `expiry` | Domain expiry | domain names `{{ $last }}`, field `domain`, 30 days |
| `is_due` | Condition | `{ "$last": { "due": { "_eq": true } } }` |
| `tell` | Send Email | type *Markdown*, body `{{ expiry.message }}` |

![The options of the operation](https://raw.githubusercontent.com/arabyhost/directus-extension-domain-expiry/main/docs/options.png)

For a single name, write it in the option, or take it from an earlier step: `{{ $trigger.payload.website }}`. One run reads up to 200 names.

## What the operation gives

```json
{
  "due": true,
  "message": "example.com expires on 2027-01-14, in 19 days (registrar: Example Registrar).",
  "domains": [
    { "id": 1, "domain": "example.com", "status": "expires_soon", "due": true, "expires_on": "2027-01-14", "days_left": 19, "registrar": "Example Registrar" }
  ]
}
```

`due` is true when at least one domain needs a look. `id` is there when the names came from a collection.

| Status | Meaning | `due` |
| --- | --- | --- |
| `ok` | Expires later than your limit | |
| `expires_soon` | Expires within your limit | yes |
| `expired` | The date has passed | yes |
| `on_hold` | The registry or the registrar stopped it, so it does not work | yes |
| `redemption` | Deleted, and can still be restored, usually for a higher fee | yes |
| `pending_delete` | About to be deleted | yes |
| `not_found` | Not registered | yes |
| `no_date` | The registry does not publish the date | |
| `unreachable` | The registry did not answer this time | |

The step takes the failure path, with a `message` and a `code`, when there is no domain name in the option or when no registry answered at all.

## How the dates are read

Over [RDAP](https://about.rdap.org/), the public service that replaced WHOIS. IANA's list says which registry answers for each ending, and that registry is asked directly. `shop.example.co.uk` is read as `example.co.uk`.

Two things to know:

- **Some countries publish nothing this way**, `.eg`, `.sa` and `.de` among them. Those names get the status `no_date`, so keep their dates by hand.
- **The date of a `.com` or `.net` domain moves a year ahead on the day it expires**, before the owner has paid, and moves back if nobody does. A later date is not proof of payment. The invoice of your registrar is.

There is more about this in [our guide to watching domains](https://arabyhost.com/en/guides/domain-expiry-monitoring/), with other ways to do it.

## What leaves your server

The domain's name, to its own registry, and a request for IANA's list once a day. The registries are many and their addresses change, so the extension asks for the permission to read any `https://` address. Nothing is sent to ArabyHost.

## Development

`npm install`, then `npm test` and `npm run build`. `npm run e2e -- 12.8.0` starts that version of Directus in Docker with the packed extension, and runs the flow above.

---

Made by [ArabyHost](https://arabyhost.com/en/). Not affiliated with Directus. [MIT licence](https://github.com/arabyhost/directus-extension-domain-expiry/blob/main/LICENSE).
