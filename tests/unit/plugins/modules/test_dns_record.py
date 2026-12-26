# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

import base64

import pytest

from ansible_collections.arabyhost.cpanel.plugins.modules import dns_record


def b64(text):
    return base64.b64encode(text.encode()).decode()


def row(line, name, record_type, *data, ttl=14400):
    return {"type": "record", "line_index": line, "dname_b64": b64(name), "record_type": record_type, "ttl": ttl, "data_b64": [b64(part) for part in data]}


@pytest.mark.parametrize(
    "name, full",
    [
        ("@", "example.com."),
        ("", "example.com."),
        ("example.com", "example.com."),
        ("Example.COM.", "example.com."),
        ("www", "www.example.com."),
        ("www.example.com", "www.example.com."),
        ("www.example.com.", "www.example.com."),
        ("*.shop", "*.shop.example.com."),
        ("_dmarc", "_dmarc.example.com."),
        ("notexample.com", "notexample.com.example.com."),
    ],
)
def test_record_name(name, full):
    assert dns_record.record_name(name, "Example.com.") == full


@pytest.mark.parametrize(
    "record_type, text, data",
    [
        ("A", " 203.0.113.10 ", ["203.0.113.10"]),
        ("AAAA", "2001:DB8:0:0::1", ["2001:db8::1"]),
        ("CNAME", "Shops.Example.net", ["shops.example.net."]),
        ("CNAME", "_abc.acm-validations.aws.", ["_abc.acm-validations.aws."]),
        ("MX", "10  mail.example.net.", ["10", "mail.example.net."]),
        ("MX", "0 .", ["0", "."]),
        ("SRV", "10 5 443 sip.example.net", ["10", "5", "443", "sip.example.net."]),
        ("CAA", '0 Issue "letsencrypt.org"', ["0", "issue", "letsencrypt.org"]),
        ("CAA", "0 iodef mailto:a@example.com", ["0", "iodef", "mailto:a@example.com"]),
        ("TXT", "v=spf1 a mx ~all", ["v=spf1 a mx ~all"]),
    ],
)
def test_parse(record_type, text, data):
    assert dns_record.parse(record_type, text) == data


@pytest.mark.parametrize(
    "record_type, text",
    [
        ("A", "203.0.113.256"),
        ("A", "2001:db8::1"),
        ("AAAA", "203.0.113.1"),
        ("CNAME", "localhost"),
        ("CNAME", "."),
        ("CNAME", "https://example.net/"),
        ("CNAME", "a.example.net b.example.net"),
        ("MX", "mail.example.net"),
        ("MX", "ten mail.example.net"),
        ("MX", "10 192.0.2.1"),
        ("SRV", "10 443 sip.example.net"),
        ("CAA", "issue letsencrypt.org"),
        ("CAA", '0 issue "open'),
        ("TXT", ""),
        ("TXT", '"v=spf1 -all"'),
        ("TXT", "مرحبا"),
    ],
)
def test_parse_refuses(record_type, text):
    with pytest.raises(ValueError):
        dns_record.parse(record_type, text)


def test_read_zone():
    serial, records = dns_record.read_zone(
        [
            {"type": "comment", "line_index": 0, "text_b64": b64("; a zone")},
            {"type": "control", "line_index": 1, "text_b64": b64("$TTL 14400")},
            row(2, "example.com.", "SOA", "ns1.example.net.", "admin.example.net.", "2026122601", "3600", "1800", "1209600", "86400"),
            row(6, "www", "CNAME", "example.com."),
            row(7, "example.com.", "MX", "0", "mail"),
            row(8, "default._domainkey", "TXT", "v=DKIM1; p=AAAA", "BBBB"),
            row(9, "@", "AAAA", "2001:0db8::0001", ttl=300),
            {"type": "control", "line_index": 10, "text_b64": b64("$ORIGIN lab")},
            row(11, "db", "A", "192.0.2.1"),
        ],
        "example.com",
    )
    assert serial == "2026122601"
    assert [(r["line"], r["name"], r["type"], r["ttl"], r["data"]) for r in records[1:]] == [
        (6, "www.example.com.", "CNAME", 14400, ["example.com."]),
        (7, "example.com.", "MX", 14400, ["0", "mail.example.com."]),
        (8, "default._domainkey.example.com.", "TXT", 14400, ["v=DKIM1; p=AAAABBBB"]),
        (9, "example.com.", "AAAA", 300, ["2001:db8::1"]),
        (11, "db.lab.example.com.", "A", 14400, ["192.0.2.1"]),
    ]


ONE = {"line": 5, "ttl": 14400, "data": ["192.0.2.1"]}
TWO = {"line": 6, "ttl": 14400, "data": ["192.0.2.2"]}


@pytest.mark.parametrize(
    "existing, wanted, ttl, exclusive, state, add, edit, remove",
    [
        ([], [["192.0.2.1"]], None, False, "present", [{"ttl": 14400, "data": ["192.0.2.1"]}], [], []),
        ([ONE], [["192.0.2.1"]], None, False, "present", [], [], []),
        ([ONE], [["192.0.2.1"]], 14400, False, "present", [], [], []),
        ([ONE], [["192.0.2.1"]], 300, False, "present", [], [dict(ONE, ttl=300)], []),
        ([ONE], [["192.0.2.2"]], None, False, "present", [{"ttl": 14400, "data": ["192.0.2.2"]}], [], []),
        ([ONE], [["192.0.2.2"]], None, True, "present", [], [dict(ONE, data=["192.0.2.2"])], []),
        ([ONE, TWO], [["192.0.2.2"]], None, True, "present", [], [], [5]),
        ([ONE, TWO], [["192.0.2.3"]], None, True, "present", [], [dict(ONE, data=["192.0.2.3"])], [6]),
        ([ONE], [["192.0.2.1"], ["192.0.2.2"]], None, True, "present", [{"ttl": 14400, "data": ["192.0.2.2"]}], [], []),
        ([ONE, TWO], [], None, False, "absent", [], [], [5, 6]),
        ([ONE, TWO], [["192.0.2.1"]], None, False, "absent", [], [], [5]),
        ([TWO], [["192.0.2.1"]], None, False, "absent", [], [], []),
    ],
)
def test_plan(existing, wanted, ttl, exclusive, state, add, edit, remove):
    result = dns_record.plan(existing, wanted, ttl, exclusive, state)
    assert result[:3] == (add, edit, remove)
    left = [record["data"] for record in result[3]]
    if state == "absent":
        assert not any(data in left for data in wanted or left)
    elif exclusive:
        assert left == wanted
    else:
        assert all(data in left for data in wanted + [record["data"] for record in existing])


def test_strings():
    parts = dns_record.strings("TXT", ["a" * 600])
    assert [len(part) for part in parts] == [255, 255, 90]
    assert dns_record.strings("MX", ["10", "mail.example.net."]) == ["10", "mail.example.net."]
