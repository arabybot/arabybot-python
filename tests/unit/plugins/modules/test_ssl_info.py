# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

from ansible_collections.arabyhost.cpanel.plugins.modules.ssl_info import certificates

NOW = 1798761600  # 2027-01-01T00:00:00Z
DAY = 86400


def host(name, seconds, **more):
    return {"servername": name, "fqdns": [name], "certificate": dict({"not_after": str(NOW + seconds), "is_self_signed": "0"}, **more)}


def test_order_and_days():
    found = certificates([host("b.example", 2 * DAY), host("a.example", 2 * DAY - 1), host("c.example", -1)], NOW)
    assert [(certificate["name"], certificate["days_left"]) for certificate in found] == [("c.example", -1), ("a.example", 1), ("b.example", 2)]
    assert found[2]["not_after"] == "2027-01-03T00:00:00Z"


def test_only_those_that_expire_soon():
    hosts = [host("a.example", 14 * DAY), host("b.example", 14 * DAY - 1), host("c.example", -30 * DAY)]
    assert [certificate["name"] for certificate in certificates(hosts, NOW, 14)] == ["c.example", "b.example"]


def test_missing_parts():
    hosts = [{"servername": "none.example", "certificate": None}, {"servername": "empty.example"}, host("own.example", DAY, is_self_signed=1)]
    assert certificates(hosts, NOW) == [
        {
            "name": "own.example",
            "domains": ["own.example"],
            "not_after": "2027-01-02T00:00:00Z",
            "days_left": 1,
            "issuer": None,
            "self_signed": True,
            "autossl": False,
        }
    ]
