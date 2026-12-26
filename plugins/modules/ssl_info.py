#!/usr/bin/python

# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

DOCUMENTATION = r"""
module: ssl_info
short_description: Tell when the certificates of a cPanel account expire
version_added: 1.0.0
description:
  - Lists the websites of a cPanel account that have a certificate, with the day it expires and who issued it.
  - It asks cPanel which certificates are installed and does not open the websites, so it also sees those that are not
    reachable from outside.
author: "ArabyHost (@arabyhost)"
extends_documentation_fragment:
  - arabyhost.cpanel.account
attributes:
  check_mode:
    description: Can run in C(check_mode) and return changed status prediction without modifying the target.
    support: full
  diff_mode:
    description: Will return details on what has changed when in diff mode.
    support: none
options:
  expiring_within:
    description:
      - Return only the certificates that expire within this number of days, and those that have expired.
      - AutoSSL usually renews a certificate well before its last two weeks, so V(14) finds what is stuck.
    type: int
"""

EXAMPLES = r"""
- name: Look for certificates that nobody renewed
  arabyhost.cpanel.ssl_info:
    host: server.example.net
    username: demo
    api_token: "{{ cpanel_token }}"
    expiring_within: 14
  delegate_to: localhost
  register: ssl

- name: Fail when there is one
  ansible.builtin.assert:
    that: ssl.certificates | length == 0
    fail_msg: "{{ ssl.certificates | map(attribute='name') | join(', ') }}"
"""

RETURN = r"""
certificates:
  description: The websites with a certificate, the one that expires first at the top.
  returned: success
  type: list
  elements: dict
  contains:
    name:
      description: Name of the website.
      type: str
      sample: example.com
    domains:
      description: The names that the certificate covers.
      type: list
      elements: str
      sample: [example.com, www.example.com]
    not_after:
      description: When the certificate expires, in UTC.
      type: str
      sample: '2027-02-23T13:31:49Z'
    days_left:
      description: Full days until then. The number is negative when the certificate has expired.
      type: int
      sample: 59
    issuer:
      description: Who issued the certificate.
      type: str
      sample: Let's Encrypt
    self_signed:
      description: Whether the server signed the certificate itself, so that browsers warn about it.
      type: bool
      sample: false
    autossl:
      description: Whether AutoSSL installed the certificate and renews it.
      type: bool
      sample: true
"""

import time

from ansible.module_utils.basic import AnsibleModule

from ansible_collections.arabyhost.cpanel.plugins.module_utils.cpanel import CPanel, CPanelError, argument_spec


def certificates(hosts, now, expiring_within=None):
    """Return the certificates in the answer of cPanel, the first to expire at the top."""
    found = []
    for host in hosts:
        certificate = host.get("certificate") or {}
        if not certificate.get("not_after"):
            continue
        ends = int(certificate["not_after"])
        days = int((ends - now) // 86400)
        if expiring_within is not None and days >= expiring_within:
            continue
        found.append(
            {
                "name": host.get("servername"),
                "domains": certificate.get("domains") or host.get("fqdns") or [],
                "not_after": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(ends)),
                "days_left": days,
                "issuer": certificate.get("issuer.organizationName") or certificate.get("issuer.commonName"),
                "self_signed": str(certificate.get("is_self_signed")) == "1",
                "autossl": str(certificate.get("is_autossl")) == "1",
            }
        )
    return sorted(found, key=lambda certificate: (certificate["not_after"], certificate["name"] or ""))


def main():
    module = AnsibleModule(argument_spec=argument_spec(expiring_within=dict(type="int")), supports_check_mode=True)
    try:
        hosts = CPanel(module.params).uapi("SSL", "installed_hosts")
    except CPanelError as error:
        module.fail_json(msg=f"The certificates could not be read: {error}")
    module.exit_json(changed=False, certificates=certificates(hosts, time.time(), module.params["expiring_within"]))


if __name__ == "__main__":
    main()
