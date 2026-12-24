# ArabyBot provider for Apache Airflow

[![Tests](https://github.com/arabybot/airflow-provider-arabybot/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/airflow-provider-arabybot/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Send WhatsApp messages from an [Apache Airflow](https://airflow.apache.org) DAG, or when one fails. The messages go over the official WhatsApp Business API through [ArabyBot](https://arabybot.com).

- `WhatsAppTemplateOperator` sends an approved template, at any time.
- `WhatsAppTextOperator` sends a free text to someone who wrote to your number in the last 24 hours.
- `WhatsAppNotifier` sends a template from `on_failure_callback` or `on_success_callback`.
- `ArabyBotHook` gives your own Python tasks the same connection.

When Airflow tries a task again, ArabyBot recognises the message and does not send it twice.

Tested with Airflow 2.10, 2.11, 3.0, 3.1 and 3.4.

## Install

```bash
pip install https://github.com/arabybot/airflow-provider-arabybot/releases/download/1.0.0/airflow_provider_arabybot-1.0.0-py3-none-any.whl
```

It brings one other package, ArabyBot's Python client, which has no dependencies of its own.

## The connection

1. In ArabyBot's dashboard, open Developer tools and create a send key. It starts with `abk_`.
2. In Airflow, open Admin, then Connections, and add one of the type **ArabyBot** with the id `arabybot_default`. Put the key in **Send key**.

Or set it as an environment variable:

```bash
export AIRFLOW_CONN_ARABYBOT_DEFAULT='{"conn_type": "arabybot", "password": "abk_..."}'
```

If the key can send from more than one number, add the one to use to the connection's extra field: `{"from": "966501234567"}`.

## Tell someone that a DAG failed

An alert usually reaches someone who has not written to your number that day, so WhatsApp asks for a template that Meta has approved. Create one in ArabyBot, for example `pipeline_failed`:

> The pipeline {{1}} failed. Run: {{2}}. Open Airflow to see the log.

```python
from datetime import datetime

from airflow.sdk import DAG  # Airflow 2: from airflow import DAG
from airflow_provider_arabybot.notifications.whatsapp import WhatsAppNotifier

with DAG(
    dag_id="sales",
    start_date=datetime(2026, 1, 1),
    schedule="@daily",
    on_failure_callback=WhatsAppNotifier(
        to=["966501234567", "201001234567"],
        template="pipeline_failed",
        language="en",
        variables=["{{ dag.dag_id }}", "{{ run_id }}"],
    ),
):
    ...
```

Give the same notifier to a single task to hear about that task only, and add `{{ ti.task_id }}` to its variables. WhatsApp refuses a variable with line breaks, so each one is made one line and cut at 300 characters.

## Send a message as a task

```python
from airflow_provider_arabybot.operators.whatsapp import WhatsAppTemplateOperator

WhatsAppTemplateOperator(
    task_id="report_is_ready",
    to="966501234567",
    template="report_ready",
    language="en",
    variables=["{{ ds }}"],
)
```

The task's result is ArabyBot's number for the message. `to`, `template`, `language`, `variables`, `header`, `buttons` and `reference` take Jinja templates.

## In your own Python task

```python
from airflow_provider_arabybot.hooks.arabybot import ArabyBotHook

hook = ArabyBotHook()
sent = hook.send_template(to="966501234567", template="order_shipped", variables=["Sara", "1042"], reference="order-1042-shipped")
status = hook.get_conn().whatsapp.message(sent["id"])["status"]  # accepted, queued, sent, delivered, read or failed
```

## Documentation

- [WhatsApp alerts from Airflow, step by step](https://arabybot.com/integrations/airflow)
- [ArabyBot's APIs](https://arabybot.com/developers)
- An example DAG is in [`example_dags`](example_dags/example_arabybot.py)

ArabyBot is a paid service with a trial. This provider is made by ArabyBot and is not part of the Apache Airflow project. Apache Airflow is a trademark of the Apache Software Foundation.

MIT licensed. Questions: support@arabybot.com
