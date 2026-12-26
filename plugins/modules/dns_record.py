#!/usr/bin/python

# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

from __future__ import annotations

DOCUMENTATION = r"""
module: dns_record
short_description: Manage DNS records in the zone of a cPanel account
version_added: 1.0.0
description:
  - Adds, changes and removes records in a DNS zone that a cPanel hosting account edits in its Zone Editor.
  - It changes records only on the nameservers of the hosting company. When the domain uses the nameservers of another
    company, such as Cloudflare, nobody sees these records.
author: "ArabyHost (@arabyhost)"
extends_documentation_fragment:
  - arabyhost.cpanel.account
attributes:
  check_mode:
    description: Can run in C(check_mode) and return changed status prediction without modifying the target.
    support: full
  diff_mode:
    description: Will return details on what has changed when in diff mode.
    support: full
options:
  zone:
    description:
      - The domain that has the zone, for example V(example.com). A subdomain is in the zone of its domain.
    type: str
    required: true
  name:
    description:
      - Name of the record. Both V(www) and V(www.example.com) work, and V(@) is the domain itself.
    type: str
    default: '@'
  type:
    description:
      - Type of the record.
    type: str
    required: true
    choices: [A, AAAA, CAA, CNAME, MX, SRV, TXT]
  value:
    description:
      - The values, as they stand in a zone file.
      - V(MX) begins with the priority, V(SRV) with priority, weight and port, and V(CAA) looks like
        V(0 issue "letsencrypt.org"). Host names are always complete, so the dot at their end may be missing.
      - V(TXT) is the plain text without quotes around it. Texts of more than 255 bytes are split for you.
      - Required when O(state=present). Without it, O(state=absent) removes every record of this name and type.
    type: list
    elements: str
  ttl:
    description:
      - Time to live in seconds.
      - Without it, new records get 14400 and existing ones keep what they have.
    type: int
  exclusive:
    description:
      - Whether O(value) is everything that this name and type may have, so that other values are replaced or removed.
      - It is always so for V(CNAME), of which a name can have only one.
      - Take care with V(TXT) on the domain itself, where the SPF record and the verifications of other services live.
    type: bool
    default: false
  state:
    description:
      - Whether the records should exist.
    type: str
    choices: [present, absent]
    default: present
notes:
  - cPanel decides separately whether mail of the domain stays on the server. After you point V(MX) to another
    company, look at B(Email Routing) in cPanel too.
"""

EXAMPLES = r"""
- name: Point shop.example.com to its server, and to nothing else
  arabyhost.cpanel.dns_record:
    host: server.example.net
    username: demo
    api_token: "{{ cpanel_token }}"
    zone: example.com
    name: shop
    type: A
    value: 203.0.113.10
    exclusive: true
  delegate_to: localhost

- name: Add a verification beside the other TXT records of the domain
  arabyhost.cpanel.dns_record:
    host: server.example.net
    username: demo
    api_token: "{{ cpanel_token }}"
    zone: example.com
    type: TXT
    value: google-site-verification=abc123
  delegate_to: localhost

- name: Receive mail at Google Workspace, and no longer on this server
  arabyhost.cpanel.dns_record:
    host: server.example.net
    username: demo
    api_token: "{{ cpanel_token }}"
    zone: example.com
    type: MX
    value: 1 smtp.google.com
    exclusive: true
  delegate_to: localhost

- name: Several records, with the account written once
  module_defaults:
    group/arabyhost.cpanel.cpanel:
      host: server.example.net
      username: demo
      api_token: "{{ cpanel_token }}"
  delegate_to: localhost
  block:
    - name: Only Let's Encrypt may issue certificates
      arabyhost.cpanel.dns_record:
        zone: example.com
        type: CAA
        value: 0 issue "letsencrypt.org"
        exclusive: true

    - name: The old campaign is over
      arabyhost.cpanel.dns_record:
        zone: example.com
        name: summer
        type: CNAME
        state: absent
"""

RETURN = r"""
records:
  description: The records of this name and type after the task.
  returned: success
  type: list
  elements: dict
  contains:
    name:
      description: Full name of the record.
      type: str
      sample: shop.example.com
    type:
      description: Type of the record.
      type: str
      sample: A
    value:
      description: The value, as it stands in a zone file.
      type: str
      sample: 203.0.113.10
    ttl:
      description: Time to live in seconds.
      type: int
      sample: 14400
"""

import base64
import ipaddress
import json
import re
import shlex

from ansible.module_utils.basic import AnsibleModule

from ansible_collections.arabyhost.cpanel.plugins.module_utils.cpanel import CPanel, CPanelError, argument_spec

DEFAULT_TTL = 14400
# Which part of a value is a host name, and how many parts there are.
HOSTS = {"CNAME": (0, 1), "MX": (1, 2), "SRV": (3, 4)}


def absolute(name, origin):
    """Return a name of a zone file in full, with the dot at its end."""
    name = name.lower()
    if name in ("@", ""):
        return origin
    return name if name.endswith(".") else f"{name}.{origin}"


def record_name(name, zone):
    """Return the full name of the record that the user means."""
    name, zone = name.strip().lower().rstrip("."), zone.strip().lower().rstrip(".")
    if name in ("", "@", zone):
        return f"{zone}."
    return f"{name}." if name.endswith(f".{zone}") else f"{name}.{zone}."


def parse(record_type, text):
    """Return the parts of a value that the user wrote, or raise ValueError."""
    text = text.strip()
    if record_type == "TXT":
        if not text.isascii() or not text:
            raise ValueError("a TXT value holds ASCII characters and is not empty")
        if len(text) > 1 and text[0] == text[-1] == '"':
            raise ValueError("a TXT value is written without quotes around it")
        return [text]
    if record_type in ("A", "AAAA"):
        address = ipaddress.ip_address(text)
        if address.version != (4 if record_type == "A" else 6):
            raise ValueError("this address belongs in an {0} record".format("AAAA" if record_type == "A" else "A"))
        return [address.compressed]
    if record_type == "CAA":
        parts = shlex.split(text)
        if len(parts) != 3 or not parts[0].isdigit():
            raise ValueError('a CAA value looks like 0 issue "letsencrypt.org"')
        return [parts[0], parts[1].lower(), parts[2]]

    place, count = HOSTS[record_type]
    parts = text.split()
    if len(parts) != count or not all(part.isdigit() for part in parts[:place]):
        example = {"CNAME": "www.example.net", "MX": "10 mail.example.net", "SRV": "10 5 443 host.example.net"}[record_type]
        raise ValueError(f"this {record_type} value should look like {example}")
    host = parts[place].lower().rstrip(".")
    if not re.fullmatch(r"([a-z0-9_-]{1,63}\.)+[a-z0-9-]*[a-z][a-z0-9-]*", host) and not (record_type != "CNAME" and parts[place] == "."):
        raise ValueError(f"{parts[place]} is not a complete host name")
    return parts[:place] + [f"{host}."]


def read_zone(rows, zone):
    """Return the serial number and the records in the answer of cPanel, with every name in full."""
    serial, records, origin = None, [], f"{zone.lower().rstrip('.')}."
    for row in rows:
        if row.get("type") == "control":
            control = base64.b64decode(row.get("text_b64") or "").decode("utf-8", "replace").split()
            if len(control) > 1 and control[0].upper() == "$ORIGIN":
                origin = absolute(control[1], origin)
        if row.get("type") != "record":
            continue
        record_type = row["record_type"].upper()
        data = [base64.b64decode(part).decode("utf-8", "replace") for part in row["data_b64"]]
        if record_type == "SOA":
            serial = data[2]
        elif record_type == "TXT":
            data = ["".join(data)]
        elif record_type in HOSTS:
            place = HOSTS[record_type][0]
            data[place] = absolute(data[place], origin)
        elif record_type == "AAAA":
            data = [ipaddress.ip_address(data[0]).compressed]
        name = absolute(base64.b64decode(row["dname_b64"]).decode("utf-8", "replace"), origin)
        records.append({"line": int(row["line_index"]), "name": name, "type": record_type, "ttl": int(row["ttl"]), "data": data})
    return serial, records


def plan(existing, wanted, ttl, exclusive, state):
    """Return what to add, to edit and to remove, and the records as they will be."""
    add, edit, remove, after = [], [], [], []
    if state == "absent":
        for record in existing:
            if not wanted or record["data"] in wanted:
                remove.append(record["line"])
            else:
                after.append(record)
        return add, edit, remove, after

    others = [record for record in existing if record["data"] not in wanted]
    for data in wanted:
        same = [record for record in existing if record["data"] == data]
        if same:
            new = dict(same[0], ttl=ttl or same[0]["ttl"])
            if new != same[0]:
                edit.append(new)
        elif exclusive and others:
            old = others.pop(0)
            new = dict(old, data=data, ttl=ttl or old["ttl"])
            edit.append(new)
        else:
            new = {"data": data, "ttl": ttl or DEFAULT_TTL}
            add.append(new)
        after.append(new)
    if exclusive:
        remove = [record["line"] for record in others]
    else:
        after = others + after
    return add, edit, remove, after


def strings(record_type, data):
    """Return the parts as mass_edit_zone wants them. One string of a TXT record holds 255 bytes."""
    if record_type != "TXT":
        return data
    return [data[0][start:start + 255] for start in range(0, len(data[0]), 255)]


def show(record_type, data):
    if record_type == "CAA":
        return f'{data[0]} {data[1]} "{data[2]}"'
    return " ".join(data)


def main():
    module = AnsibleModule(
        argument_spec=argument_spec(
            zone=dict(type="str", required=True),
            name=dict(type="str", default="@"),
            type=dict(type="str", required=True, choices=["A", "AAAA", "CAA", "CNAME", "MX", "SRV", "TXT"]),
            value=dict(type="list", elements="str"),
            ttl=dict(type="int"),
            exclusive=dict(type="bool", default=False),
            state=dict(type="str", choices=["present", "absent"], default="present"),
        ),
        required_if=[("state", "present", ["value"])],
        supports_check_mode=True,
    )
    zone, record_type, ttl = module.params["zone"].strip().lower().rstrip("."), module.params["type"], module.params["ttl"]
    name = record_name(module.params["name"], zone)
    exclusive = module.params["exclusive"] or record_type == "CNAME"

    wanted = []
    for text in module.params["value"] or []:
        try:
            data = parse(record_type, text)
        except ValueError as error:
            module.fail_json(msg=f"The value {text!r} is not right: {error}.")
        if data not in wanted:
            wanted.append(data)
    if module.params["state"] == "present" and not wanted:
        module.fail_json(msg="The option value is empty. Use state=absent to remove records.")
    if record_type == "CNAME" and len(wanted) > 1:
        module.fail_json(msg="A name can have only one CNAME record.")
    if ttl is not None and ttl < 1:
        module.fail_json(msg="The option ttl takes a number of seconds.")

    cpanel = CPanel(module.params)
    try:
        serial, records = read_zone(cpanel.uapi("DNS", "parse_zone", zone=zone), zone)
        existing = [record for record in records if record["name"] == name and record["type"] == record_type]
        add, edit, remove, after = plan(existing, wanted, ttl, exclusive, module.params["state"])
        changed = bool(add or edit or remove)

        if add and record_type in ("A", "AAAA") and len(after) > len(wanted):
            module.warn(f"{name.rstrip('.')} has other {record_type} records too, and visitors are spread over all of them. Set exclusive to replace them.")

        if changed and not module.check_mode:
            values = {"zone": zone, "serial": serial}
            for number, record in enumerate(add):
                values[f"add-{number}"] = json.dumps(
                    {"dname": name, "ttl": record["ttl"], "record_type": record_type, "data": strings(record_type, record["data"])}
                )
            for number, record in enumerate(edit):
                values[f"edit-{number}"] = json.dumps(
                    {
                        "line_index": record["line"],
                        "dname": name,
                        "ttl": record["ttl"],
                        "record_type": record_type,
                        "data": strings(record_type, record["data"]),
                    }
                )
            for number, line in enumerate(remove):
                values[f"remove-{number}"] = line
            # cPanel refuses the change when somebody else has edited the zone since it was read, as the serial shows.
            cpanel.uapi("DNS", "mass_edit_zone", **values)
    except CPanelError as error:
        module.fail_json(msg=f"The zone {zone} was not changed: {error}")

    def lines(rows):
        return "".join(sorted(f"{name} {row['ttl']} {record_type} {show(record_type, row['data'])}\n" for row in rows))

    module.exit_json(
        changed=changed,
        records=[{"name": name.rstrip("."), "type": record_type, "value": show(record_type, row["data"]), "ttl": row["ttl"]} for row in after],
        diff={"before": lines(existing), "after": lines(after)},
    )


if __name__ == "__main__":
    main()
