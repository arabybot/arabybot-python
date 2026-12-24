# arabybot, WhatsApp from the command line

Sends a WhatsApp message when a backup ends, a disk fills up or an order ships: one command at the end of a script, in cron or in a pipeline. It uses WhatsApp's official Business API through an ArabyBot account, so no phone or browser has to stay open.

```
export ARABYBOT_SEND_KEY=abk_your_key
docker run --rm -e ARABYBOT_SEND_KEY arabybot/arabybot:1 templates
docker run --rm -e ARABYBOT_SEND_KEY arabybot/arabybot:1 send -to 201001234567 -template backup_done -lang en -var web-1 -var 03:12
df -h / | docker run -i --rm -e ARABYBOT_SEND_KEY arabybot/arabybot:1 send -to 201001234567 -text -
```

The exit code says what a script should do next: `0` done, `1` refused, `2` wrong command, `3` not reached, so the same command may work in a while. Give a message its own `-ref` and it can be tried again without arriving twice. Every command takes `-json`.

As a Kubernetes job, take the key from a secret:

```yaml
containers:
  - name: tell-the-team
    image: arabybot/arabybot:1
    args: [send, -to, '201001234567', -template, backup_done, -lang, en, -var, web-1, -var, '03:12']
    env:
      - name: ARABYBOT_SEND_KEY
        valueFrom: {secretKeyRef: {name: arabybot, key: send-key}}
```

## Before you start

You need an ArabyBot account whose plan has Developer tools, a WhatsApp number connected to it, and a send key from the dashboard. The key starts with `abk_`.

A template that Meta approved reaches a person at any hour. A free text (`-text`) reaches someone who wrote to you in the last 24 hours.

- [How to set it up, step by step](https://arabybot.com/integrations/command-line?lang=en) ([بالعربية](https://arabybot.com/integrations/command-line))
- [The same program as a snap](https://snapcraft.io/arabybot), and [for macOS and Windows](https://github.com/arabybot/arabybot-go/releases)
- [The API behind it](https://arabybot.com/developers?lang=en)

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. Built every week from [arabybot/containers](https://github.com/arabybot/containers), so the base image keeps its security fixes. Also at `ghcr.io/arabybot/arabybot`.
