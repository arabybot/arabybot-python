# WhatsApp notifications for Ansible

The collection `arabybot.notify` tells people on WhatsApp how a playbook went.

- **The callback plugin `whatsapp`** sends one message when a playbook fails. It names the hosts, the task that stopped them and the reason. A hundred failed hosts are still one message. No playbook has to change.
- **The role `whatsapp`** sends an approved template from any point of a playbook, once for the play and not once for each host.

> Server alert: **fails.yml failed on 5 of 6 hosts**
> Details: **web1, web2, web3 and 1 more: Restart nginx: Unable to start service nginx: the port 80 is taken; db1: unreachable**
> Sent by your monitoring system.

Messages go out from your own business number over the official WhatsApp Business API, through [ArabyBot](https://arabybot.com/?lang=en). You need an ArabyBot account with a connected number, a send key, which begins with `abk_`, and a template.

## Install

```console
$ ansible-galaxy collection install arabybot.notify
```

It needs ansible-core 2.18 or newer on the control node, and nothing on the hosts. From the source: `ansible-galaxy collection install git+https://github.com/arabybot/ansible-collection-notify.git,v1.0.0`.

WhatsApp delivers a business message at any hour only when it uses a template that Meta approved. Make one in ArabyBot under WhatsApp templates, in the *utility* category, with two variables:

> Server alert: {{1}}
> Details: {{2}}
> Sent by your monitoring system.

## A message when a playbook fails

```ini
# ansible.cfg
[defaults]
callbacks_enabled = arabybot.notify.whatsapp

[callback_arabybot_whatsapp]
api_key_file = ~/.arabybot.key
phones = 201001234567, 966501234567
template = server_alert
```

That is all. Try it with a playbook that has to fail:

```yaml
# fails.yml
- name: Try the message
  hosts: all
  gather_facts: false
  tasks:
    - name: Restart nginx
      ansible.builtin.fail:
        msg: "Unable to start service nginx: the port 80 is taken"
```

With four hosts in the inventory, each of the two phones gets this once:

> Server alert: **fails.yml failed on 4 of 4 hosts**
> Details: **web1, web2, web3 and 1 more: Restart nginx: Unable to start service nginx: the port 80 is taken**
> Sent by your monitoring system.

Every setting is an environment variable too, which suits a pipeline:

| `ansible.cfg` | Environment | Default | What it is |
| --- | --- | --- | --- |
| `api_key` | `ARABYBOT_KEY` | | The send key |
| `api_key_file` | `ARABYBOT_KEY_FILE` | | A file with the send key, so that it stays out of `ansible.cfg` |
| `phones` | `ARABYBOT_PHONES` | | The phones with their country codes, digits only |
| `template` | `ARABYBOT_TEMPLATE` | | Name of the approved template |
| `language` | `ARABYBOT_LANGUAGE` | `en` | Language of the template |
| `sender` | `ARABYBOT_SENDER` | | The number to send from, when the account has more than one |
| `send_on` | `ARABYBOT_SEND_ON` | `failure` | `always` also tells about the runs that went well |
| `reason` | `ARABYBOT_REASON` | `true` | `false` leaves the error text out |

- Errors that a playbook ignores or rescues are no failure. A run in check mode sends nothing.
- The text of a task with `no_log` is never sent. Other error texts can hold secrets too: a command line, for example. If yours do, set `reason = false`.
- A message that cannot be sent is a warning on the screen. It does not change how the playbook ends.
- Ansible itself has to end for the message to go out. A run that is killed, or a playbook with a syntax error, sends nothing. For a nightly run, let the scheduler watch the exit code as well.

## A template from a playbook

```yaml
# release.yml
- name: Release the shop
  hosts: all
  gather_facts: false
  tasks:
    - name: Install the new version
      ansible.builtin.debug:
        msg: your own tasks

    - name: Tell the team
      ansible.builtin.import_role:
        name: arabybot.notify.whatsapp
      vars:
        whatsapp_template: deployment_finished
        whatsapp_variables: ["{{ shop_version }}", "{{ ansible_play_hosts | length }}"]
        whatsapp_reference: shop-{{ shop_version }}
```

The rest belongs in the inventory, where each environment names its own people:

```yaml
# group_vars/all.yml
whatsapp_api_key: "{{ vault_arabybot_key }}"
whatsapp_phones: ['201001234567', '966501234567']
```

| Variable | Default | What it is |
| --- | --- | --- |
| `whatsapp_api_key` | | The send key |
| `whatsapp_phones` | | The phones with their country codes, digits only |
| `whatsapp_template` | | Name of the approved template |
| `whatsapp_variables` | `[]` | Values of the template's variables, in their order |
| `whatsapp_language` | `en` | Language of the template |
| `whatsapp_reference` | | A name for this message. A phone gets the same reference only once, however often the play runs |
| `whatsapp_sender` | | The number to send from, when the account has more than one |

The role sends from the control node, nothing in check mode, and fails when a phone could not be reached. `whatsapp_result` then holds the phone, the ID, the status and the error of each message.

## Tests

Every push runs `ansible-test sanity`, the unit tests and the integration tests on ansible-core 2.18, 2.20 and 2.22. They run real playbooks against [a stand-in](tests/integration/targets/callback_whatsapp/standin.py) for ArabyBot's API. No message is sent.

Made by [ArabyBot](https://arabybot.com/developers?lang=en), WhatsApp for business teams. GPL-3.0-or-later, because a callback plugin builds on Ansible's own code. Not affiliated with WhatsApp or with Red Hat.
