# fluent-plugin-arabybot

[Fluentd](https://www.fluentd.org/) output plugin that writes to your team on WhatsApp when a matching event arrives: a payment that failed, a service that went down, a login that should not have happened. The message comes from your own business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API.

What arrives:

> Alert from checkout: card processor timed out
>
> Events: 40. Host: web-2

Forty errors in ten seconds are one message that says forty.

## Install

```bash
fluent-gem install fluent-plugin-arabybot
```

## Example

```
<filter app.**>
  @type grep
  <regexp>
    key level
    pattern /^(error|fatal)$/
  </regexp>
</filter>

<match app.**>
  @type arabybot
  api_key "#{ENV['ARABYBOT_KEY']}"
  to 201001234567,966501234567
  template log_alert
  language en
  variables ["$.service", "$.message", "${count}", "${hostname}"]
</match>
```

To keep storing the events as well, put this plugin in a `<store>` of [`copy`](https://docs.fluentd.org/output/copy).

## Set up

1. **Your number.** [Create an ArabyBot account](https://arabybot.com/?lang=en) and connect your WhatsApp Business number. Under *Developer tools* create a send key, which starts with `abk_`. ArabyBot is a paid service, and Meta charges template messages by the recipient's country.
2. **The template.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create one in the *utility* category and put its name in `template`. The one for the example above:

   > Alert from {{1}}: {{2}}
   > Events: {{3}}. Host: {{4}}
   > Sent by your log server.

## How messages are grouped

- Events with the same tag that arrive within 10 seconds are one message. It shows the first event.
- After a message the tag stays **quiet** for 10 minutes. Its events are counted, and the next message says how many there were.
- A retry never sends the same message twice, even when the answer was lost on the way.

To group by service instead of tag, name the field in the buffer:

```
  <buffer service>
    flush_interval 10s
  </buffer>
```

## Settings

| Name | What it is | Default |
| --- | --- | --- |
| `api_key` | The send key | required |
| `to` | The phones to write to, with their country codes | required |
| `template` | The name of an approved template | required |
| `language` | The template's language, such as `en` or `ar` | the template's own |
| `variables` | The values of the template, in order: a field (`$.message`, `$.kubernetes.pod_name`) or a text with `${tag}`, `${time}`, `${hostname}` and `${count}` | none |
| `quiet` | How long a group stays quiet after a message. `0` switches this off | `10m` |
| `max_length` | Longer values are cut to this many characters | `300` |
| `missing` | What stands in the message when the event has no such field | `-` |
| `time_format` | How `${time}` is written | `%Y-%m-%d %H:%M:%S %z` |
| `from` | The number to send from, when the account has more than one | the account's default |

[Buffer settings](https://docs.fluentd.org/configuration/buffer-section) work as in every output plugin. A message that ArabyBot refuses for good, such as one with a wrong key, is reported in Fluentd's log with the reason and is not repeated. Phones are shortened in the log and the key is never written.

With several workers each worker keeps its own quiet time.

MIT license.
