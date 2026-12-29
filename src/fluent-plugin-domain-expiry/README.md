# fluent-plugin-domain-expiry

[Fluentd](https://www.fluentd.org/) input plugin that reports how many days are left until your domain names expire. When a domain is lost, the website, the mail and the certificates go with it, and the reminder often went to somebody who left the company.

```
<source>
  @type domain_expiry
  domains example.com,shop.example.co.uk,https://example.net/
  tag domain.expiry
</source>
```

Every 12 hours each name becomes one event:

```json
{"domain":"example.com","status":"ok","expires_on":"2027-08-13","registrar":"Example Registrar, Inc.","days_left":227,"watched":"example.com"}
```

- **From the registry itself.** Dates are read over [RDAP](https://about.rdap.org/), the public service that replaced WHOIS. No key and no account.
- **Finds the domain in what you write.** `shop.example.co.uk` is looked up as `example.co.uk`.
- **More than dates.** It also says when a domain is on hold, was not renewed or is about to be deleted.

## Install

```bash
fluent-gem install fluent-plugin-domain-expiry
```

## Only what needs somebody

With `within_days` an event comes only for a name with that many days left or fewer, or one that is in trouble. Send it wherever your alerts go:

```
<source>
  @type domain_expiry
  domains example.com,example.net
  within_days 30
  interval 1d
</source>

<match domain.expiry>
  @type slack
  # …
</match>
```

## Settings

| Name | What it is | Default |
| --- | --- | --- |
| `domains` | The names to watch, separated by commas. A web address works too. Names in other alphabets are written in their `xn--` form, which a [converter](https://arabyhost.com/en/tools/punycode-converter/) gives you | required |
| `tag` | The tag of the events | `domain.expiry` |
| `interval` | How often the registries are asked, once an hour at most | `12h` |
| `within_days` | Emit only names with this many days left or fewer, and names in trouble | every name |
| `timeout` | How long to wait for a registry | `10s` |

## What `status` says

| `status` | What it means |
| --- | --- |
| `ok` | The domain is registered; `days_left` counts down |
| `expired` | The date has passed and the domain can usually still be renewed |
| `on_hold` | The registrar or the registry switched the domain off |
| `redemption` | It was not renewed; getting it back is possible for about a month and costs more |
| `pending_delete` | It is about to be free for anybody |
| `not_found` | Nobody has registered it |
| `no_date` | The registry publishes no date. This is so for many countries, `.eg`, `.sa` and `.de` among them |
| `unreachable` | The registry did not answer; the next round asks again |

If you look after domains for others, the guide to [watching expiry dates](https://arabyhost.com/en/guides/domain-expiry-monitoring/) shows what else to keep an eye on.

MIT license.
