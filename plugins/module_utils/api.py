# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

"""Sends one approved WhatsApp template through ArabyBot."""

from __future__ import annotations

import json
import re
import time
from urllib.error import HTTPError

from ansible.module_utils.common.text.converters import to_native
from ansible.module_utils.urls import open_url

WAIT = 2  # seconds before the second try


class NotSent(Exception):
    """The message was not sent, for the reason in the text."""


class NotNow(NotSent):
    """A second try may work."""


def one_line(text, longest):
    """Return a text that fits a variable of a template: WhatsApp refuses line breaks, tabs and long runs of spaces."""
    text = re.sub(r"\s+", " ", to_native(text)).strip()
    return text if len(text) <= longest else text[: longest - 1].rstrip() + "\u2026"


def hide(phone):
    """Keep a phone recognisable in a log that others may read."""
    return f"{phone[:4]}...{phone[-3:]}"


def send_template(url, key, data, timeout=15):
    """Send, with a second try after a hiccup. The reference in the data keeps the second try from arriving twice."""
    try:
        return _post(url, key, data, timeout)
    except NotNow:
        time.sleep(WAIT)
        return _post(url, key, data, timeout)


def _post(url, key, data, timeout):
    try:
        with open_url(
            url,
            method="POST",
            data=json.dumps(data),
            headers={"Accept": "application/json", "Authorization": f"Bearer {key}", "Content-Type": "application/json"},
            timeout=timeout,
            follow_redirects="none",  # the key goes to ArabyBot and nowhere else
            use_netrc=False,
            http_agent="ansible-collection-notify",
        ) as response:
            return _answer(response.read())
    except HTTPError as error:
        answer = _answer(error.read())
        reason = f"{answer['error_code']}: {answer.get('message_en', '')}" if "error_code" in answer else f"HTTP status {error.code}"
        raise (NotNow if error.code == 429 or error.code >= 500 else NotSent)(reason) from None
    except Exception as error:  # open_url() has a dozen ways to say that nobody answered
        raise NotNow(f"no answer from ArabyBot: {to_native(error)}") from None


def _answer(text):
    try:
        answer = json.loads(text or "")
    except ValueError:
        return {}
    return answer if isinstance(answer, dict) else {}
