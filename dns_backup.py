#!/usr/bin/env python3
"""Save every DNS zone of your accounts as a zone file, and print what changed."""
import difflib
import os
import sys
from datetime import datetime
from pathlib import Path

from libcloud.dns.providers import get_driver
from libcloud.dns.types import Provider

ACCOUNTS = [
    (Provider.CLOUDFLARE, os.environ.get("CLOUDFLARE_TOKEN"), {}),
    (Provider.DIGITAL_OCEAN, os.environ.get("DIGITALOCEAN_TOKEN"), {}),
]
FOLDER = Path.home() / "dns-backup"
HOSTS = {"CNAME", "DNAME", "MX", "NS", "PTR", "SRV"}  # these end in a host name


def full(name, domain):
    """Some companies return "www", others "www.example.com", others nothing."""
    name = (name or "@").rstrip(".")
    if name == "@" or name == domain:
        return domain + "."
    return name + "." if name.endswith("." + domain) else f"{name}.{domain}."


def quoted(text):
    """TXT needs quotation marks, and at most 255 bytes in each piece."""
    if len(text) > 1 and text[0] == text[-1] == '"':
        return text
    raw = text.encode()
    pieces = [raw[i : i + 255] for i in range(0, len(raw), 255)] or [b""]
    escaped = lambda b: "\\" + chr(b) if b in b'"\\' else chr(b) if 31 < b < 127 else f"\\{b:03d}"
    return " ".join('"' + "".join(map(escaped, piece)) + '"' for piece in pieces)


def line(record, domain):
    kind, data, extra = str(record.type), str(record.data), record.extra or {}
    if kind in ("TXT", "SPF"):
        data = quoted(data)
    elif kind in HOSTS:
        *numbers, host = data.split()  # MX and SRV keep their numbers here or in "extra"
        wanted = {"MX": ["priority"], "SRV": ["port", "weight", "priority"]}.get(kind, [])
        for key in wanted:
            if len(numbers) < len(wanted) and extra.get(key) is not None:
                numbers.insert(0, str(extra[key]))
        host = full(host, domain) if host == "@" else host.rstrip(".") + "."
        data = " ".join([*numbers, host])
    ttl = record.ttl or extra.get("ttl") or record.zone.ttl or 3600
    ttl = 300 if ttl == 1 else ttl  # Cloudflare writes 1 for "automatic"
    note = ""
    if kind in ("A", "AAAA", "CNAME") and extra.get("proxied") is not None:  # Cloudflare reads this back
        note = f" ; cf_tags=cf-proxied:{str(extra['proxied']).lower()}"
    return f"{full(record.name, domain)}\t{ttl}\tIN\t{kind}\t{data}{note}"


def save(zone, folder):
    domain = zone.domain.rstrip(".")
    lines = sorted({line(record, domain) for record in zone.list_records() if str(record.type) != "SOA"})
    if not lines:
        return print(f"{domain}: no records came back, the old file stays", file=sys.stderr)
    file = folder / f"{domain}.zone"
    old = file.read_text().splitlines() if file.exists() else []
    if old == lines:
        return
    if old:
        file.rename(folder / f"{domain}.{datetime.now():%Y-%m-%d-%H%M}.zone")
    file.write_text("\n".join(lines) + "\n")
    print("\n".join(difflib.unified_diff(old, lines, f"{domain} before", f"{domain} now", lineterm="", n=0)))


def main():
    FOLDER.mkdir(mode=0o700, exist_ok=True)
    for provider, token, options in ACCOUNTS:
        if token:
            for zone in get_driver(provider)(token, **options).list_zones():
                save(zone, FOLDER)


if __name__ == "__main__":
    main()
