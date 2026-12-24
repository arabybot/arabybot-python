# WhatsApp notifications for CI pipelines

Tells your team on WhatsApp when a build or a deploy fails, or when it is done. It works as a **Woodpecker** or **Drone** plugin and as a **GitLab CI** job, and [as a GitHub action](https://github.com/arabybot/ci-whatsapp).

> **[FAILED] octocat/shop main**
> Fix the cart (sara) https://ci.example.com/repos/1/pipeline/42

## Woodpecker and Drone

```yaml
  - name: tell the team
    image: arabybot/ci-whatsapp:1
    settings:
      key:
        from_secret: arabybot_key
      to: [201001234567, 966501234567]
      template: server_alert
    when:
      - status: failure
```

## GitLab CI

```yaml
tell the team:
  stage: .post
  image:
    name: arabybot/ci-whatsapp:1
    entrypoint: ['']
  when: on_failure
  variables:
    ARABYBOT_TO: '201001234567, 966501234567'
    ARABYBOT_TEMPLATE: server_alert
    ARABYBOT_STATUS: failure
  script:
    - ci-whatsapp
```

`ARABYBOT_KEY` is a masked variable of the project.

## Before you start

You need an ArabyBot account whose plan has Developer tools, a WhatsApp number connected to it, and a send key from the dashboard. The key starts with `abk_`.

WhatsApp delivers a business message at any hour only when it uses a template that Meta approved. Make one in ArabyBot under WhatsApp templates, in the *utility* category, with two variables, such as `Server alert: {{1}}` and `Details: {{2}}`.

[The steps, with the template to copy](https://arabybot.com/integrations/github-actions?lang=en) ([بالعربية](https://arabybot.com/integrations/github-actions)).

Made by [ArabyBot](https://arabybot.com/?lang=en), a platform for customer messages in Arabic on WhatsApp, Instagram, Messenger and TikTok. Built every week from [arabybot/containers](https://github.com/arabybot/containers), so the base image keeps its security fixes. Also at `ghcr.io/arabybot/ci-whatsapp`.
