# Missed calls from your phone system to WhatsApp

For [Asterisk](https://www.asterisk.org/), systems built on it, and [Kamailio](https://www.kamailio.org/). When nobody answers a call:

- **your team** gets a WhatsApp message with the caller's number, the line and the time
- **the caller** can press 1 to continue on WhatsApp, and gets a message from your business number

Messages go through [ArabyBot](https://arabybot.com/integrations/asterisk?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected. ArabyBot is a paid service; Meta charges template messages by the recipient's country.

| File | What it is |
|---|---|
| `arabybot-missed-call` | A shell script that sends the message. Needs `curl`, nothing else. |
| `arabybot-missed-call.conf` | Its settings. |
| `asterisk/extensions_arabybot.conf` | The dial plan for Asterisk. |
| `kamailio/arabybot-missed-call.cfg` | A route for Kamailio. It sends the message itself and does not need the script. |
| `tests/` | What we test with. |

## Before you start

**1. In ArabyBot.** Connect your WhatsApp number, then create a send key under *Developer tools*. It starts with `abk_`.

**2. Two templates.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create both in the *utility* category:

`missed_call_staff`, two variables:

> Missed call from {{1}}
> Line and time: {{2}}
> Sent by your phone system.

`missed_call`, one variable, for the caller:

> You called {{1}} and asked to continue here. Write your question, and we will answer in this chat.

## Asterisk

```
install -m 755 arabybot-missed-call /usr/local/bin/
install -m 640 -g asterisk arabybot-missed-call.conf /etc/
install -d -m 750 -o asterisk -g asterisk /var/lib/arabybot-missed-call
```

Write the key, your country's code and your team's numbers into `/etc/arabybot-missed-call.conf`, then see what a number becomes. This sends nothing:

```
arabybot-missed-call check 01001234567
```

Copy `extensions_arabybot.conf` to `/etc/asterisk/`, and include it at the end of `extensions.conf`:

```
#include extensions_arabybot.conf
```

Then send each incoming call through `arabybot-watch` before it rings. The word in brackets is the name of the line in the message:

```
exten => 0225551234,1,Gosub(arabybot-watch,s,1(Sales))
 same => n,Dial(PJSIP/101&PJSIP/102,25)
```

A queue needs `setinterfacevar=yes` in `queues.conf`, so that the dial plan can see who answered.

To let the caller press 1, record a sentence such as "To continue on WhatsApp, press 1" as `custom/arabybot-press-1`, and send unanswered calls to `arabybot-offer`:

```
 same => n,Goto(arabybot-offer,s,1)
```

### FreePBX and Issabel

Both read `extensions_custom.conf`, so the dial plan goes there. In FreePBX, add a *Custom Destination* with the target `arabybot-watch,s,1(Sales)`, switch on *Return*, and choose the ring group or queue as the next destination. Then point the inbound route at it. For the offer, use a second one with the target `arabybot-offer,s,1` as the ring group's destination if no answer.

We tested the dial plan on plain Asterisk, not inside these two.

## Kamailio

Copy `kamailio/arabybot-missed-call.cfg` beside `kamailio.cfg`. The first lines of the file say what goes where: three `#!define` lines, one `include_file`, and `route(ARABYBOT_MISSED);` as the first line of your failure route.

Give each user a WhatsApp number, from a table of your database or by hand. The `s:` tells `kamcmd` that both are text:

```
kamcmd htable.sets arabybot_phones s:101 s:201001234567
```

On Debian 13 and newer the module `http_async_client` is in the package `kamailio-extra-modules`. Debian 12 and Ubuntu 24.04 do not have it; the packages of kamailio.org do.

The key then stands in `kamailio.cfg`, so nobody but root and Kamailio's user should be able to read that file.

## What it does not do

- It writes to mobile numbers only when `MOBILE` is set. A landline has no WhatsApp, but your team still hears about it.
- It does not write to a caller who has not pressed 1. WhatsApp's rules ask for the person's agreement first.
- The same person gets one message an hour (`QUIET`), and all messages together are limited (`MAX_PER_HOUR`), because a caller's number can be forged.

## Tested with

Real calls from a small SIP phone (`tests/`), with a stand-in for ArabyBot, so nobody received a message: answered, busy, not answered, given up, a queue with and without an answer, voicemail, a hidden number, press 1, press another key, and quotes in the caller's number.

MIT licence. Made by [ArabyBot](https://arabybot.com).
