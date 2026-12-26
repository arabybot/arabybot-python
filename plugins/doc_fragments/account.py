# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations


class ModuleDocFragment:
    DOCUMENTATION = r"""
options:
  host:
    description:
      - The server's own name, the one in the address of your cPanel.
      - Do not use a website that stands behind Cloudflare or another proxy, because it does not answer on the port of cPanel.
    type: str
    required: true
  port:
    description:
      - The port of cPanel.
    type: int
    default: 2083
  username:
    description:
      - The cPanel username.
    type: str
    required: true
  api_token:
    description:
      - An API token of the account. Create it in cPanel under B(Security), B(Manage API Tokens).
      - If the option is not set, the value of the environment variable E(CPANEL_API_TOKEN) is used.
    type: str
    required: true
  validate_certs:
    description:
      - Whether to check the certificate of the server. The token can do everything that the account can do, so switch
        this off only for a test.
    type: bool
    default: true
  timeout:
    description:
      - Time to wait for each answer, in seconds.
    type: int
    default: 60
notes:
  - The module runs on the host of the task and talks to cPanel over HTTPS. Use C(connection=local) or
    C(delegate_to=localhost), as nothing can be installed on a shared hosting account.
  - This collection is not affiliated with cPanel, L.L.C.
"""
