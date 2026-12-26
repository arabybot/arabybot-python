# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

import io
import json
from unittest.mock import MagicMock
from urllib.error import HTTPError, URLError

import pytest

from ansible_collections.arabyhost.cpanel.plugins.module_utils import cpanel

PARAMS = {"host": "server.example.net", "port": 2083, "username": "demo", "api_token": "SECRET", "validate_certs": True, "timeout": 5}


@pytest.fixture
def open_url(monkeypatch):
    mock = MagicMock()
    monkeypatch.setattr(cpanel, "open_url", mock)
    return mock


def answers(mock, value):
    text = value if isinstance(value, bytes) else json.dumps(value).encode()
    mock.return_value.__enter__.return_value.read.return_value = text


def test_uapi(open_url):
    answers(open_url, {"status": 1, "data": [1], "errors": None})
    assert cpanel.CPanel(PARAMS).uapi("DNS", "parse_zone", zone="example.com") == [1]
    assert open_url.call_args.args == ("https://server.example.net:2083/execute/DNS/parse_zone",)
    options = open_url.call_args.kwargs
    assert options["data"] == b"zone=example.com"
    assert options["headers"]["Authorization"] == "cpanel demo:SECRET"
    assert options["validate_certs"] is True
    assert options["follow_redirects"] == "none"
    assert options["use_netrc"] is False


@pytest.mark.parametrize(
    "answer, reason",
    [
        ({"status": 0, "errors": ["No.", "Never."]}, "No.; Never."),
        ({"status": 0, "errors": None}, "gave no reason"),
    ],
)
def test_uapi_refuses(open_url, answer, reason):
    answers(open_url, answer)
    with pytest.raises(cpanel.Refusal, match=reason):
        cpanel.CPanel(PARAMS).uapi("DNS", "parse_zone")


@pytest.mark.parametrize("answer", [b"<html>Welcome</html>", b"[]", b""])
def test_another_server_answers(open_url, answer):
    answers(open_url, answer)
    with pytest.raises(cpanel.CPanelError, match="not cPanel's"):
        cpanel.CPanel(PARAMS).uapi("DNS", "parse_zone")


@pytest.mark.parametrize(
    "error, reason",
    [
        (HTTPError("", 401, "", {}, io.BytesIO()), "refused the username or the API token"),
        (HTTPError("", 301, "", {}, io.BytesIO()), "answers with a redirect"),
        (HTTPError("", 500, "", {}, io.BytesIO()), "HTTP status 500"),
        (URLError("timed out"), "no answer from https://server.example.net:2083"),
    ],
)
def test_no_answer(open_url, error, reason):
    open_url.side_effect = error
    with pytest.raises(cpanel.CPanelError, match=reason) as caught:
        cpanel.CPanel(PARAMS).uapi("DNS", "parse_zone")
    assert not isinstance(caught.value, cpanel.Refusal)
    assert "SECRET" not in str(caught.value)


def test_upload(open_url):
    answers(open_url, {"status": 1, "data": {"succeeded": 1}})
    cpanel.CPanel(PARAMS).upload("folder", "a.zip", b"\x00\r\n--\xff")
    body = open_url.call_args.kwargs["data"]
    line = open_url.call_args.kwargs["headers"]["Content-Type"].split("boundary=")[1].encode()
    parts = body.split(b"--" + line)
    assert parts[1] == b'\r\nContent-Disposition: form-data; name="dir"\r\n\r\nfolder\r\n'
    assert b'name="file-1"; filename="a.zip"' in parts[2]
    assert parts[2].endswith(b"\r\n\r\n\x00\r\n--\xff\r\n")
    assert parts[3] == b"--\r\n"


def test_upload_that_did_not_arrive(open_url):
    answers(open_url, {"status": 1, "data": {"succeeded": 0, "uploads": [{"reason": "You are over your disk quota."}]}})
    with pytest.raises(cpanel.Refusal, match="disk quota"):
        cpanel.CPanel(PARAMS).upload("folder", "a.zip", b"")


@pytest.mark.parametrize(
    "result, reason",
    [
        ({"data": [{"result": 0, "err": "No such file"}], "event": {"result": 1}}, "No such file"),
        ({"data": [{"result": 1}], "error": "File exists\n", "event": {"result": 1}}, "File exists"),
        ({"data": [], "event": {"result": 0, "reason": "The feature is off"}}, "The feature is off"),
        ({}, "gave no reason"),
    ],
)
def test_fileman_refuses(open_url, result, reason):
    answers(open_url, {"cpanelresult": result})
    with pytest.raises(cpanel.Refusal, match=reason):
        cpanel.CPanel(PARAMS).fileman("fileop", op="extract")


def test_fileman_returns_what_was_printed(open_url):
    answers(open_url, {"cpanelresult": {"data": [{"result": 1, "output": "a\n"}, {"result": 1, "output": None}], "event": {"result": 1}}})
    assert cpanel.CPanel(PARAMS).fileman("fileop", op="extract") == "a\n"
    assert b"cpanel_jsonapi_user=demo" in open_url.call_args.kwargs["data"]
