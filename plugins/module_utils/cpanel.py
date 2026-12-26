# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

"""The API of one cPanel account, with its token."""

from __future__ import annotations

import json
import secrets
from urllib.error import HTTPError
from urllib.parse import urlencode

from ansible.module_utils.basic import env_fallback
from ansible.module_utils.common.text.converters import to_bytes, to_native
from ansible.module_utils.urls import open_url


def argument_spec(**options):
    """Return the options of a module: those of the account and its own."""
    return dict(
        host=dict(type="str", required=True),
        port=dict(type="int", default=2083),
        username=dict(type="str", required=True),
        api_token=dict(type="str", required=True, no_log=True, fallback=(env_fallback, ["CPANEL_API_TOKEN"])),
        validate_certs=dict(type="bool", default=True),
        timeout=dict(type="int", default=60),
        **options,
    )


class CPanelError(Exception):
    """The server could not be asked."""


class Refusal(CPanelError):
    """cPanel understood the question and said no."""


class CPanel:
    def __init__(self, params):
        self.base = f"https://{params['host']}:{params['port']}"
        self.username = params["username"]
        self.token = params["api_token"]
        self.validate_certs = params["validate_certs"]
        self.timeout = params["timeout"]

    def uapi(self, module, function, **values):
        """Call a function of UAPI and return its data."""
        answer = self._send(f"/execute/{module}/{function}", to_bytes(urlencode(values)), "application/x-www-form-urlencoded")
        return self._uapi_data(answer)

    def upload(self, folder, name, content):
        """Put one file into a folder of the account's home."""
        line = f"ansible-{secrets.token_hex(16)}"
        head = (
            f'--{line}\r\nContent-Disposition: form-data; name="dir"\r\n\r\n{folder}\r\n'
            f'--{line}\r\nContent-Disposition: form-data; name="file-1"; filename="{name}"\r\n'
            "Content-Type: application/octet-stream\r\n\r\n"
        )
        body = b"".join((to_bytes(head), content, to_bytes(f"\r\n--{line}--\r\n")))
        data = self._uapi_data(self._send("/execute/Fileman/upload_files", body, f"multipart/form-data; boundary={line}"))
        if data.get("succeeded") != 1:
            reasons = [upload.get("reason") for upload in data.get("uploads") or [] if upload.get("reason")]
            raise Refusal("; ".join(reasons) or "cPanel did not take the file and gave no reason")

    def fileman(self, function, **values):
        """Run an operation of the File Manager that UAPI does not have, through API 2. Return what the server's tools printed."""
        values.update(
            cpanel_jsonapi_user=self.username,
            cpanel_jsonapi_apiversion="2",
            cpanel_jsonapi_module="Fileman",
            cpanel_jsonapi_func=function,
        )
        answer = self._send("/json-api/cpanel", to_bytes(urlencode(values)), "application/x-www-form-urlencoded")
        result = answer.get("cpanelresult") or {}
        rows = [row for row in result.get("data") or [] if isinstance(row, dict)]
        event = result.get("event") or {}
        for row in rows:
            if str(row.get("result", 1)) == "0":
                raise Refusal(row.get("err") or row.get("reason") or "cPanel refused and gave no reason")
        if result.get("error") or str(event.get("result")) != "1":
            raise Refusal(to_native(result.get("error") or event.get("reason") or "cPanel refused and gave no reason").strip())
        return "".join(row.get("output") or "" for row in rows)

    @staticmethod
    def _uapi_data(answer):
        if str(answer.get("status")) != "1":
            raise Refusal("; ".join(answer.get("errors") or []) or "cPanel refused and gave no reason")
        data = answer.get("data")
        return {} if data is None else data

    def _send(self, path, body, content_type):
        try:
            with open_url(
                self.base + path,
                method="POST",
                data=body,
                headers={
                    "Accept": "application/json",
                    "Authorization": f"cpanel {self.username}:{self.token}",
                    "Content-Type": content_type,
                },
                timeout=self.timeout,
                validate_certs=self.validate_certs,
                follow_redirects="none",  # a redirect would carry the token to another place
                use_netrc=False,
                http_agent="ansible-collection-cpanel",
            ) as response:
                text = response.read()
        except HTTPError as error:
            if error.code in (401, 403):
                raise CPanelError("cPanel refused the username or the API token") from None
            if 300 <= error.code < 400:
                raise CPanelError("the server answers with a redirect: use the server's own name, not a site behind a proxy") from None
            raise CPanelError(f"the server answered with HTTP status {error.code}") from None
        except Exception as error:  # open_url() has a dozen ways to say that nobody answered
            raise CPanelError(f"no answer from {self.base}: {to_native(error)}") from None
        try:
            answer = json.loads(text)
        except ValueError:
            answer = None
        if not isinstance(answer, dict):
            raise CPanelError("the answer is not cPanel's: check that the host is a cPanel server")
        return answer
