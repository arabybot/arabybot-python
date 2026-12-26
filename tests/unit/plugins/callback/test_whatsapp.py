# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from ansible_collections.arabybot.notify.plugins.callback import whatsapp
from ansible_collections.arabybot.notify.plugins.module_utils.api import NotSent

OPTIONS = {
    "api_key": "abk_1",
    "api_key_file": None,
    "phones": ["201001234567"],
    "template": "server_alert",
    "language": "en",
    "sender": None,
    "send_on": "failure",
    "reason": True,
    "api_url": "https://app.example.com/api",
}


@pytest.fixture
def sent(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(whatsapp, "send_template", mock)
    monkeypatch.setattr(whatsapp.context, "CLIARGS", {"check": False})
    return mock


def callback(**options):
    plugin = whatsapp.CallbackModule(display=MagicMock(verbosity=0))
    values = {**OPTIONS, **options}
    plugin.get_option = values.get
    # What Ansible's own set_options() does needs the loader of its plugins
    whatsapp.CallbackBase.set_options, original = lambda *args, **kwargs: None, whatsapp.CallbackBase.set_options
    try:
        plugin.set_options()
    finally:
        whatsapp.CallbackBase.set_options = original
    plugin.playbook = "site.yml"
    return plugin


def failed(plugin, host, task, result, **more):
    event = MagicMock(_result=result)
    event._host.get_name.return_value = host
    event._task.get_name.return_value = task
    plugin.v2_runner_on_failed(event, **more)


def stats(**failures):
    numbers = {host: {"failures": count, "unreachable": 0, "changed": 0} for host, count in failures.items()}
    return MagicMock(processed=numbers, summarize=numbers.get)


def warnings(plugin):
    return [call.args[0] for call in plugin._display.warning.call_args_list]


def test_one_message_for_a_hundred_hosts(sent):
    plugin = callback()
    hosts = [f"web{number:03}" for number in range(100)]
    for host in hosts:
        failed(plugin, host, "Install nginx", {"msg": "No package\n  nginx"})
    plugin.v2_playbook_on_stats(stats(**dict.fromkeys(hosts, 1)))
    assert sent.call_count == 1
    url, key, data = sent.call_args.args
    assert (url, key) == ("https://app.example.com/api", "abk_1")
    assert data["variables"] == [
        "site.yml failed on 100 of 100 hosts",
        "web000, web001, web002 and 97 more: Install nginx: No package nginx",
    ]
    assert "from" not in data
    assert len(data["reference"]) <= 80


def test_long_texts_are_cut(sent):
    plugin = callback()
    hosts = [f"web{number:03}" for number in range(100)]
    for host in hosts:
        failed(plugin, host, "task " * 100, {"msg": f"reason of {host} " * 100})
    plugin.v2_playbook_on_stats(stats(**dict.fromkeys(hosts, 1)))
    assert 590 < len(sent.call_args.args[2]["variables"][1]) <= 600


def test_the_first_item_of_a_loop_that_failed(sent):
    plugin = callback()
    event = MagicMock()
    event._host.get_name.return_value = "web1"
    event._task.get_name.return_value = "Install"
    for text in ("No package ngnix", "No package crul"):
        event._result = {"msg": text}
        plugin.v2_runner_item_on_failed(event)
    event._result = {"msg": "One or more items failed"}
    plugin.v2_runner_on_failed(event)
    plugin.v2_playbook_on_stats(stats(web1=1))
    assert sent.call_args.args[2]["variables"][1] == "web1: Install: No package ngnix"


def test_rescued_and_ignored(sent):
    plugin = callback()
    failed(plugin, "web1", "Rescued", {"msg": "x"})
    failed(plugin, "web1", "Ignored", {"msg": "x"}, ignore_errors=True)
    plugin.v2_playbook_on_stats(stats(web1=0))
    assert not sent.called


def test_a_failure_that_no_task_explains(sent):
    plugin = callback()
    plugin.v2_playbook_on_stats(stats(web1=1))
    assert sent.call_args.args[2]["variables"] == ["site.yml failed on 1 of 1 host", "web1"]


@pytest.mark.parametrize(
    "result, expected",
    [
        ({"msg": "non-zero return code", "stderr": "disk full"}, "non-zero return code"),
        ({"msg": "", "stderr": "disk full"}, "disk full"),
        ({"msg": ["a", "b"]}, "['a', 'b']"),
        ({"censored": "hidden", "msg": "hunter2"}, "the error text is hidden by no_log"),
        ({}, ""),
    ],
)
def test_reason(sent, result, expected):
    assert callback().reason(result) == expected
    assert callback(reason=False).reason(result) == ""


def test_check_mode(sent, monkeypatch):
    monkeypatch.setattr(whatsapp.context, "CLIARGS", {"check": True})
    callback(send_on="always").v2_playbook_on_stats(stats(web1=1))
    assert not sent.called


def test_always(sent):
    callback(send_on="always").v2_playbook_on_stats(stats(web1=0, web2=0))
    assert sent.call_args.args[2]["variables"] == ["site.yml finished on 2 hosts", "Nothing had to change"]


def test_every_phone_is_tried(sent):
    sent.side_effect = [NotSent("INVALID_NUMBER: No WhatsApp there."), {}]
    plugin = callback(phones=["201001234567", " 966501234567", "201001234567"], sender="201112223334")
    plugin.v2_playbook_on_stats(stats(web1=1))
    messages = [call.args[2] for call in sent.call_args_list]
    assert [message["to"] for message in messages] == ["201001234567", "966501234567"]
    assert messages[0]["reference"] != messages[1]["reference"]
    assert messages[0]["from"] == "201112223334"
    assert warnings(plugin) == ["The WhatsApp message to 2010...567 was not sent: INVALID_NUMBER: No WhatsApp there."]


@pytest.mark.parametrize(
    "options, expected",
    [
        ({"api_key": None}, "api_key or api_key_file is not set"),
        ({"phones": []}, "phones and template have to be set"),
        ({"template": None}, "phones and template have to be set"),
        ({"phones": ["+201001234567"]}, "+201001234567 is not a phone number"),
        ({"phones": ["01001234567"]}, "01001234567 is not a phone number"),
        ({"api_key": None, "api_key_file": "/there/is/no/file"}, "the key file cannot be read"),
    ],
)
def test_wrong_settings_switch_it_off(sent, options, expected):
    plugin = callback(**options)
    assert plugin.disabled is True
    assert len(warnings(plugin)) == 1
    assert expected in warnings(plugin)[0]


def test_key_from_a_file(sent, tmp_path):
    path = tmp_path / "key"
    path.write_text("abk_2\n", encoding="utf-8")
    callback(api_key=None, api_key_file=str(path)).v2_playbook_on_stats(stats(web1=1))
    assert sent.call_args.args[1] == "abk_2"
