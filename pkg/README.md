# snakemake-logger-plugin-arabybot

[![Tests](https://github.com/arabybot/snakemake-logger-plugin-arabybot/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/snakemake-logger-plugin-arabybot/actions/workflows/tests.yml)

A logger plugin for [Snakemake](https://snakemake.github.io) 9.12 or newer.

This plugin sends one WhatsApp message when a workflow has finished or failed, so that nobody has to watch a run that takes hours. The message goes over the official WhatsApp Business API through [ArabyBot](https://arabybot.com/?lang=en), to one number or to several.

It says whatever your template says: the name of the workflow, whether it finished or failed, how many jobs were done, how long it took, which rules failed and the first error. Snakemake's own output on the terminal stays as it is.

## Install

```bash
pip install snakemake-logger-plugin-arabybot
```

It brings one other package, ArabyBot's Python client, which has no dependencies of its own.

## Before the first run

1. In the [ArabyBot dashboard](https://arabybot.com/developers?lang=en), open Developer tools and create a send key. It starts with `abk_`.
2. Create a message template and wait until it is approved. WhatsApp asks for one because the message usually reaches somebody who has not written to your number that day. For example `workflow_done`, category Utility:

> The workflow {{1}} has {{2}}. Jobs done: {{3}}. Time: {{4}}.

3. Give the key as an environment variable, so that it does not show up in the process list or in a profile:

```bash
export SNAKEMAKE_LOGGER_ARABYBOT_API_KEY=abk_...
```

## Run a workflow

```bash
snakemake --cores 8 --logger arabybot \
  --logger-arabybot-to 966501234567 201001234567 \
  --logger-arabybot-template workflow_done
```

The message reads: "The workflow rna-seq has finished. Jobs done: 148 of 148. Time: 3 h 12 min."

The same in a [profile](https://snakemake.readthedocs.io/en/stable/executing/cli.html#profiles):

```yaml
logger: arabybot
logger-arabybot-to:
  - "966501234567"
logger-arabybot-template: workflow_done
logger-arabybot-min-minutes: 10
```

## Choose what the message says

`--logger-arabybot-variables` names what fills `{{1}}`, `{{2}}` and so on, in this order:

| Name | Example |
| --- | --- |
| `name` | rna-seq (the working directory, or `--logger-arabybot-name`) |
| `result` | finished, or failed |
| `jobs` | 148 of 148 |
| `duration` | 3 h 12 min |
| `failed` | align (2 jobs), call_variants |
| `error` | the first error, on one line |
| `host` | the computer the workflow ran on |

A template for failures only, `workflow_failed`, could be "The workflow {{1}} failed on {{2}} after {{3}}. Rules: {{4}}.":

```bash
snakemake --cores 8 --logger arabybot \
  --logger-arabybot-to 966501234567 \
  --logger-arabybot-template workflow_failed \
  --logger-arabybot-on failure \
  --logger-arabybot-variables name host duration failed
```

An empty value is sent as "-", because WhatsApp refuses empty variables. Long ones are cut at 300 characters.

## When there is no message

- A dry run (`-n`) and a run with nothing to be done send nothing.
- `--logger-arabybot-min-minutes 10` keeps short runs quiet, failed ones too.
- If Snakemake itself is killed, for example by the scheduler or because the memory ran out, no message can be sent.
- If ArabyBot refuses a message, the reason is printed to stderr. The workflow's result and exit code do not change.

## License

MIT
