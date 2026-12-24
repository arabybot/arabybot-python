# Alertmanager and Grafana alerts on WhatsApp

Receives the webhooks of [Prometheus Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/) and of Grafana's alerting, and sends each alert to the phones you choose, from your own business number over the official WhatsApp Business API.

```
docker run -d --name alerts -p 127.0.0.1:9094:9094 -e ARABYBOT_SEND_KEY arabybot/alertmanager-whatsapp:1 \
  -receiver oncall=201001234567,966501234567 \
  -receiver database=201009876543 \
  -template server_alert -language en
```

In Compose, next to Alertmanager:

```yaml
services:
  alertmanager:
    image: prom/alertmanager
    volumes: ['./alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro']
  whatsapp:
    image: arabybot/alertmanager-whatsapp:1
    restart: unless-stopped
    environment: [ARABYBOT_SEND_KEY]
    command: ['-receiver', 'oncall=201001234567', '-template', 'server_alert', '-language', 'en']
```

And in `alertmanager.yml`:

```yaml
route:
  receiver: whatsapp-oncall
receivers:
  - name: whatsapp-oncall
    webhook_configs:
      - url: http://whatsapp:9094/oncall
        send_resolved: true
```

In Grafana: **Alerting → Contact points → Add**, choose **Webhook** and put the same address.

## Before you start

You need an ArabyBot account whose plan has Developer tools, a WhatsApp number connected to it, and a send key from the dashboard. The key starts with `abk_`.

WhatsApp delivers a business message at any hour only when it uses a template that Meta approved. Make one in ArabyBot under WhatsApp templates, in the *utility* category, with two variables, such as `Server alert: {{1}}` and `Details: {{2}}`.

[The steps with pictures, and what the message looks like](https://arabybot.com/integrations/prometheus?lang=en) ([بالعربية](https://arabybot.com/integrations/prometheus)).

## Good to know

- When a phone could not be reached for a passing reason, the bridge answers `503` and Alertmanager tries again. Phones that already got the alert do not get it twice.
- Inside the container it listens on every address. When anyone else can reach the port, set `BRIDGE_TOKEN` and give Alertmanager the same value under `http_config.authorization.credentials`.
- `/healthz` answers `204` for your own monitoring.
- Phone numbers are shortened in the log.

[Source](https://github.com/arabybot/arabybot-go)

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. Built every week from [arabybot/containers](https://github.com/arabybot/containers), so the base image keeps its security fixes. Also at `ghcr.io/arabybot/alertmanager-whatsapp`.
