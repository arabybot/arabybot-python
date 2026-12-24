# Containers

ArabyBot's open source programs as container images, for `amd64` and `arm64`.

| Image | |
| --- | --- |
| [`alertmanager-whatsapp`](images/alertmanager-whatsapp/README.md) | Prometheus Alertmanager and Grafana alerts on WhatsApp, through the official Business API |
| [`arabybot`](images/arabybot/README.md) | Send WhatsApp messages from a script, cron or a pipeline, through the official Business API |
| [`ci-whatsapp`](images/ci-whatsapp/README.md) | Tells your team on WhatsApp how a CI pipeline ended: Woodpecker, Drone, GitLab CI, GitHub |
| [`franco-arabic`](images/franco-arabic/README.md) | Franco Arabic (Arabizi) such as "ezayak 3amel eh", written in Arabic letters, offline |
| [`postgres-arabic`](images/postgres-arabic/README.md) | PostgreSQL with functions for Arabic: one spelling per name, one form per phone number |

```
docker pull ghcr.io/arabybot/alertmanager-whatsapp
```

`images.json` lists what is built and how each image is tried before it is published. The workflow builds all of them every week from their released versions, so the base images keep their security fixes.

A fault in a program itself belongs to its own repository, which each page names. More of our work: [open source at ArabyBot](https://arabybot.com/open-source?lang=en).

MIT. The programs keep their own licences.
