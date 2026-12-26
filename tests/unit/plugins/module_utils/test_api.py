# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

import io
import json
from unittest.mock import MagicMock
from urllib.error import HTTPError, URLError

import pytest

from ansible_collections.arabybot.notify.plugins.module_utils import api

URL = "https://app.example.com/api"
DATA = {"to": "201001234567", "reference": "ansible-1"}


def answer(value):
    response = MagicMock()
    response.__enter__.return_value.read.return_value = json.dumps(value).encode()
    return response


def refusal(status, text):
    return HTTPError(URL, status, "", {}, io.BytesIO(text))


@pytest.fixture
def open_url(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(api, "open_url", mock)
    monkeypatch.setattr(api.time, "sleep", lambda seconds: None)
    return mock


def test_send(open_url):
    open_url.return_value = answer({"success": True, "id": 7})
    assert api.send_template(URL, "abk_1", DATA) == {"success": True, "id": 7}
    assert open_url.call_args.args == (URL,)
    options = open_url.call_args.kwargs
    assert json.loads(options["data"]) == DATA
    assert options["headers"]["Authorization"] == "Bearer abk_1"
    assert options["follow_redirects"] == "none"


@pytest.mark.parametrize("hiccup", [refusal(503, b"busy"), refusal(429, b"{}"), URLError("timed out"), TimeoutError()])
def test_second_try(open_url, hiccup):
    open_url.side_effect = [hiccup, answer({"success": True})]
    assert api.send_template(URL, "abk_1", DATA) == {"success": True}
    first, second = open_url.call_args_list
    assert first == second


def test_no_third_try(open_url):
    open_url.side_effect = URLError("timed out")
    with pytest.raises(api.NotSent, match="no answer from ArabyBot: .*timed out"):
        api.send_template(URL, "abk_1", DATA)
    assert open_url.call_count == 2


def test_refusal(open_url):
    open_url.side_effect = refusal(404, b'{"error_code": "TEMPLATE_NOT_FOUND", "message_en": "No such template."}')
    with pytest.raises(api.NotSent, match="^TEMPLATE_NOT_FOUND: No such template.$"):
        api.send_template(URL, "abk_1", DATA)
    assert open_url.call_count == 1


def test_refusal_without_reason(open_url):
    open_url.side_effect = refusal(403, b"<html>")
    with pytest.raises(api.NotSent, match="^HTTP status 403$"):
        api.send_template(URL, "abk_1", DATA)


@pytest.mark.parametrize(
    "text, expected",
    [
        ("  a\n\n\tb    c ", "a b c"),
        ("0123456789", "0123456789"),
        ("0123456789x", "012345678\u2026"),
        ("01234567  9x", "01234567\u2026"),
    ],
)
def test_one_line(text, expected):
    assert api.one_line(text, 10) == expected


def test_hide():
    assert api.hide("201001234567") == "2010...567"
