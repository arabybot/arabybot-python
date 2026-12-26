# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

DOCUMENTATION = r"""
name: whatsapp
type: notification
short_description: Send one WhatsApp message when a playbook fails
version_added: 1.0.0
author: ArabyBot (@arabybot) <support@arabybot.com>
description:
  - When a playbook ends and a host failed or could not be reached, every phone gets one message. It names the playbook,
    the hosts, the task that stopped them and the reason. A hundred failed hosts are still one message.
  - Errors that the playbook ignored or rescued are no failure, and a run in check mode sends nothing.
  - The message goes out from your own WhatsApp Business number, through ArabyBot, with a template that Meta approved.
  - A message that cannot be sent is a warning. It never changes how the playbook ends.
requirements:
  - An ArabyBot account with a connected number and a send key.
  - An approved template whose text has two variables, the headline and the details.
options:
  api_key:
    description:
      - The send key of the ArabyBot account. It begins with V(abk_).
      - Required if O(api_key_file) is not set.
    type: str
    env:
      - name: ARABYBOT_KEY
    ini:
      - section: callback_arabybot_whatsapp
        key: api_key
  api_key_file:
    description:
      - A file that holds the send key and nothing else. Better than O(api_key) when C(ansible.cfg) is in a repository.
    type: path
    env:
      - name: ARABYBOT_KEY_FILE
    ini:
      - section: callback_arabybot_whatsapp
        key: api_key_file
  phones:
    description:
      - Who gets the message. Phone numbers with their country codes, digits only, such as V(201001234567).
    type: list
    elements: str
    required: true
    env:
      - name: ARABYBOT_PHONES
    ini:
      - section: callback_arabybot_whatsapp
        key: phones
  template:
    description:
      - Name of the approved template.
    type: str
    required: true
    env:
      - name: ARABYBOT_TEMPLATE
    ini:
      - section: callback_arabybot_whatsapp
        key: template
  language:
    description:
      - Language of the template, such as V(en) or V(ar).
    type: str
    default: en
    env:
      - name: ARABYBOT_LANGUAGE
    ini:
      - section: callback_arabybot_whatsapp
        key: language
  sender:
    description:
      - The number to send from, when the account has more than one.
    type: str
    env:
      - name: ARABYBOT_SENDER
    ini:
      - section: callback_arabybot_whatsapp
        key: sender
  send_on:
    description:
      - When to send. V(always) also tells about the runs that went well.
    type: str
    choices: [failure, always]
    default: failure
    env:
      - name: ARABYBOT_SEND_ON
    ini:
      - section: callback_arabybot_whatsapp
        key: send_on
  reason:
    description:
      - Whether the message holds the error text of the task. Switch it off when your error texts may hold secrets.
      - The text of a task with C(no_log) is never sent.
    type: bool
    default: true
    env:
      - name: ARABYBOT_REASON
    ini:
      - section: callback_arabybot_whatsapp
        key: reason
  api_url:
    description:
      - Address of the API. Only a test needs another one.
    type: str
    default: https://app.arabybot.com/api/v1/messages/template
    env:
      - name: ARABYBOT_API_URL
    ini:
      - section: callback_arabybot_whatsapp
        key: api_url
"""

EXAMPLES = r"""
ansible.cfg: |
  [defaults]
  callbacks_enabled = arabybot.notify.whatsapp

  [callback_arabybot_whatsapp]
  api_key_file = ~/.arabybot.key
  phones = 201001234567, 966501234567
  template = server_alert
"""

import os
import uuid

from ansible import context
from ansible.plugins.callback import CallbackBase

from ansible_collections.arabybot.notify.plugins.module_utils.api import NotSent, hide, one_line, send_template

# The longest values of the two variables. WhatsApp allows 1024 characters for the whole text.
TITLE = 120
DETAILS = 600


class CallbackModule(CallbackBase):
    CALLBACK_VERSION = 2.0
    CALLBACK_TYPE = "notification"
    CALLBACK_NAME = "arabybot.notify.whatsapp"
    CALLBACK_NEEDS_ENABLED = True

    def __init__(self, display=None):
        super().__init__(display=display)
        self.playbook = "playbook"
        self.stopped = {}  # by host, the last task that failed there and its reason
        self.items = {}  # by host and task, why the first item of a loop failed
        self.key = None

    def set_options(self, task_keys=None, var_options=None, direct=None):
        super().set_options(task_keys=task_keys, var_options=var_options, direct=direct)
        self.key = self.get_option("api_key")
        path = self.get_option("api_key_file")
        if not self.key and path:
            try:
                with open(path, encoding="utf-8") as handle:
                    self.key = handle.read()
            except (OSError, UnicodeDecodeError) as error:
                return self.switch_off(f"the key file cannot be read: {error}")
        self.key = (self.key or "").strip()
        phones = [phone.strip() for phone in self.get_option("phones") or [] if phone.strip()]
        if not self.key:
            return self.switch_off("api_key or api_key_file is not set")
        if not phones or not self.get_option("template"):
            return self.switch_off("phones and template have to be set")
        wrong = [phone for phone in phones if not phone.isdigit() or not 8 <= len(phone) <= 15 or phone.startswith("0")]
        if wrong:
            return self.switch_off(f"{wrong[0]} is not a phone number in digits that begins with its country code, such as 201001234567")
        self.phones = list(dict.fromkeys(phones))

    def switch_off(self, reason):
        self.disabled = True
        self._display.warning(f"No WhatsApp message will be sent: {reason}.")

    def v2_playbook_on_start(self, playbook):
        self.playbook = os.path.basename(playbook._file_name)

    def v2_runner_item_on_failed(self, result):
        # At the end of the loop the result only says that some items failed.
        self.items.setdefault((result._host.get_name(), result._task._uuid), self.reason(result._result))

    def v2_runner_on_failed(self, result, ignore_errors=False):
        host, task = result._host.get_name(), result._task
        reason = self.items.pop((host, task._uuid), None) or self.reason(result._result)
        if not ignore_errors:
            self.stopped[host] = (task.get_name(), reason)

    def v2_runner_on_unreachable(self, result):
        self.stopped[result._host.get_name()] = ("", "unreachable")

    def v2_playbook_on_stats(self, stats):
        hosts = sorted(stats.processed)
        numbers = {host: stats.summarize(host) for host in hosts}
        # What was rescued is in "stopped" too, and only the statistics know that the host went on.
        failed = [host for host in hosts if numbers[host]["failures"] or numbers[host]["unreachable"]]
        if context.CLIARGS.get("check") or not (failed or self.get_option("send_on") == "always"):
            return
        if failed:
            title = f"{self.playbook} failed on {len(failed)} of {len(hosts)} host{'s' * (len(hosts) != 1)}"
            details = self.describe(failed)
        else:
            changed = sum(number["changed"] for number in numbers.values())
            title = f"{self.playbook} finished on {len(hosts)} host{'s' * (len(hosts) != 1)}"
            details = f"{changed} task{'s' * (changed != 1)} changed something" if changed else "Nothing had to change"
        self.send(one_line(title, TITLE), one_line(details, DETAILS))

    def reason(self, result):
        """Return the error text of a task or of an item."""
        if not self.get_option("reason"):
            return ""
        if "censored" in result:
            return "the error text is hidden by no_log"
        return one_line(result.get("msg") or result.get("stderr") or "", 200)

    def describe(self, failed):
        """Name the hosts by what stopped them, the largest group first."""
        groups = {}
        for host in failed:
            groups.setdefault(self.stopped.get(host, ("", "")), []).append(host)
        parts = []
        for (task, reason), hosts in sorted(groups.items(), key=lambda group: -len(group[1])):
            names = ", ".join(hosts[:3]) + (f" and {len(hosts) - 3} more" if len(hosts) > 3 else "")
            parts.append(": ".join(filter(None, (names, one_line(task, 100), reason))))
        return "; ".join(parts)

    def send(self, title, details):
        run = uuid.uuid4().hex
        for phone in self.phones:
            data = {
                "to": phone,
                "template": self.get_option("template"),
                "language": self.get_option("language"),
                "variables": [title, details],
                "reference": f"ansible-{run}-{phone}",
            }
            if self.get_option("sender"):
                data["from"] = self.get_option("sender")
            try:
                send_template(self.get_option("api_url"), self.key, data)
                self._display.vv(f"WhatsApp message sent to {hide(phone)}: {title}")
            except NotSent as error:
                self._display.warning(f"The WhatsApp message to {hide(phone)} was not sent: {error}")
