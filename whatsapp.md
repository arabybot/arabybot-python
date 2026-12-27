---
id: whatsapp
title: WhatsApp
---

CrowdSec can forward Alerts to WhatsApp via the HTTP plugin. This guide will show you how to configure the HTTP plugin to send alerts to your phone through the WhatsApp Business Platform.

## Before you start

You need a phone number that is registered on the WhatsApp Business Platform. You can use it in one of two ways, and this guide covers both:

- directly with Meta's [Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
- through [ArabyBot](https://arabybot.com), a hosted (paid) service on top of the same platform

WhatsApp only delivers a message at any time of day if it uses a template that Meta has approved. Create a template with one variable in its body, and wait until it is approved. The configurations below expect this one:

| Name             | Language | Category | Body                                          |
| ---------------- | -------- | -------- | --------------------------------------------- |
| `crowdsec_alert` | English  | Utility  | `CrowdSec: {{1}} See cscli alerts list for more.` |

:::info
A template variable can't contain line breaks, so keep the text in `format` on a single line. The whole message body is limited to 1024 characters. If you group alerts, choose a small `group_threshold`.
:::

## Configuring the plugin

By default, the HTTP plugin configuration is located at the following paths, depending on the OS:

- **Linux** `/etc/crowdsec/notifications/http.yaml`
- **FreeBSD** `/usr/local/etc/crowdsec/notifications/http.yaml`
- **Windows** `C:\ProgramData\CrowdSec\config\notifications\http.yaml`

You can replace the file contents with one of the following configurations. In both, replace `XXXXXXXXXXX` with the phone number that receives the alerts, with its country code and without `+`.

### With Meta's Cloud API

Replace `<PHONE_NUMBER_ID>` within the URL section with the ID of your sending number, and `<ACCESS_TOKEN>` with a permanent access token.

```yaml
type: http          # Don't change
name: http_default  # Must match the registered plugin in the profile

# One of "trace", "debug", "info", "warn", "error", "off"
log_level: info

# group_wait:         # Time to wait collecting alerts before relaying a message to this plugin, eg "30s"
# group_threshold:    # Amount of alerts that triggers a message before <group_wait> has expired, eg "10"
# max_retry:          # Number of attempts to relay messages to plugins in case of error
# timeout:            # Time to wait for response from the plugin before considering the attempt a failure, eg "10s"

#-------------------------
# plugin-specific options

# The following template receives a list of models.Alert objects
# The output goes in the http request body
format: |
  {
    "messaging_product": "whatsapp",
    "to": "XXXXXXXXXXX",
    "type": "template",
    "template": {
      "name": "crowdsec_alert",
      "language": { "code": "en" },
      "components": [
        {
          "type": "body",
          "parameters": [
            {
              "type": "text",
              "text": "{{range . -}}{{range .Decisions -}}{{.Value}} will get {{.Type}} for next {{.Duration}} for triggering {{.Scenario}}. {{end -}}{{end -}}"
            }
          ]
        }
      ]
    }
  }

url: https://graph.facebook.com/v26.0/<PHONE_NUMBER_ID>/messages

method: POST
headers:
  Authorization: "Bearer <ACCESS_TOKEN>"
  Content-Type: "application/json"
```

### With ArabyBot

Replace `<SEND_KEY>` with a send key, which you create under Developer tools in the ArabyBot dashboard.

```yaml
type: http          # Don't change
name: http_default  # Must match the registered plugin in the profile

# One of "trace", "debug", "info", "warn", "error", "off"
log_level: info

# group_wait:         # Time to wait collecting alerts before relaying a message to this plugin, eg "30s"
# group_threshold:    # Amount of alerts that triggers a message before <group_wait> has expired, eg "10"
# max_retry:          # Number of attempts to relay messages to plugins in case of error
# timeout:            # Time to wait for response from the plugin before considering the attempt a failure, eg "10s"

#-------------------------
# plugin-specific options

# The following template receives a list of models.Alert objects
# The output goes in the http request body
format: |
  {
    "to": "XXXXXXXXXXX",
    "template": "crowdsec_alert",
    "language": "en",
    "variables": [
      "{{range . -}}{{range .Decisions -}}{{.Value}} will get {{.Type}} for next {{.Duration}} for triggering {{.Scenario}}. {{end -}}{{end -}}"
    ]
  }

url: https://app.arabybot.com/api/v1/messages/template

method: POST
headers:
  Authorization: "Bearer <SEND_KEY>"
  Content-Type: "application/json"
```

## Testing the plugin

Before enabling the plugin it is best to test the configuration so the configuration is validated and you can see the output of the plugin. 

```bash
cscli notifications test http_default
```

:::note
If you have changed the `name` property in the configuration file, you should replace `http_default` with the new name.
:::

## Enabling the plugin

In your profiles you will need to uncomment the `notifications` key and the `http_default` plugin list item.

```
#notifications:
# - http_default 
```

:::note
If you have changed the `name` property in the configuration file, you should replace `http_default` with the new name.
:::

:::warning
Ensure your YAML is properly formatted the `notifications` key should be at the top level of the profile.
:::

<details>

<summary>Example profile with http plugin enabled</summary>

```yaml
name: default_ip_remediation
#debug: true
filters:
 - Alert.Remediation == true && Alert.GetScope() == "Ip"
decisions:
 - type: ban
   duration: 4h
#duration_expr: Sprintf('%dh', (GetDecisionsCount(Alert.GetValue()) + 1) * 4)
#highlight-next-line
notifications:
#highlight-next-line
  - http_default
on_success: break
```

</details>

## Final Steps:

Restart CrowdSec:

```bash
sudo systemctl restart crowdsec
```

You can verify whether the plugin is properly working by triggering scenarios using tools like wapiti, nikto.
