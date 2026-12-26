"""A stand-in for the DNS records part of Cloudflare's API, for tests/apply.sh.

It keeps the records in memory, refuses what the real API refuses for these record types, and prints them as a zone
file at /zone. Usage: python3 cloudflare.py <port>
"""

import json
import re
import sys
import uuid
from http.server import BaseHTTPRequestHandler, HTTPServer

ZONES = {"a" * 32: "example.com", "b" * 32: "example.net", "c" * 32: "example.org"}
records = {}


def problem(zone, record, own_id=None):
    """Return why the API would not take a record, or None."""
    others = [r for i, r in records.items() if i != own_id and r["zone"] == zone and r["name"] == record["name"]]
    if record["name"] != ZONES[zone] and not record["name"].endswith("." + ZONES[zone]):
        return "81044 the name is outside the zone"
    if record["type"] == "MX" and record.get("priority") is None:
        return "9100 an MX record needs a priority"
    if record["type"] == "TXT":
        strings = re.findall(r'"([^"]*)"', record["content"])
        if " ".join('"%s"' % s for s in strings) != record["content"] or not all(0 < len(s) <= 255 for s in strings):
            return "9009 the TXT content is not a list of quoted strings of at most 255 bytes"
    if any(r["type"] == record["type"] and r["content"] == record["content"] for r in others):
        return "81058 an identical record exists"
    if any("CNAME" in (r["type"], record["type"]) for r in others):
        return "81053 a CNAME cannot stand beside another record"
    return None


class Handler(BaseHTTPRequestHandler):
    def answer(self, status, result=None, error=None):
        body = {"success": error is None, "errors": [{"code": int(error[:5]), "message": error}] if error else [],
                "messages": [], "result": result}
        self.send(status, json.dumps(body).encode(), "application/json")

    def send(self, status, body, kind):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def handle_one(self):
        if self.path == "/zone":
            lines = ["$TTL 300", "$ORIGIN .", "example.com SOA ns.example.com. a.example.com. 1 7200 3600 1209600 300",
                     "example.com NS ns.example.com.", "ns.example.com A 192.0.2.53", "mail.example.com A 192.0.2.25"]
            for r in sorted(records.values(), key=lambda r: (r["name"], r["type"], r["content"])):
                if r["zone"] == "a" * 32:
                    dot = "" if r["type"] == "TXT" or r["content"] == "." else "."
                    first = "%d " % r["priority"] if r["type"] == "MX" else ""
                    lines.append("%s %s %s%s%s" % (r["name"], r["type"], first, r["content"], dot))
            return self.send(200, ("\n".join(lines) + "\n").encode(), "text/plain")
        if self.path == "/count":
            return self.send(200, str(len(records)).encode(), "text/plain")

        match = re.match(r"^/client/v4/zones/([0-9a-f]{32})/dns_records(?:/([0-9a-f]{32}))?(?:\?.*)?$", self.path)
        if self.headers.get("Authorization") != "Bearer TESTTOKEN":
            return self.answer(403, error="10000 authentication error")
        if not match or match[1] not in ZONES or (match[2] and match[2] not in records):
            return self.answer(404, error="81044 record does not exist")
        zone, record_id = match.groups()
        size = int(self.headers.get("Content-Length") or 0)
        given = json.loads(self.rfile.read(size)) if size else {}
        if self.command == "DELETE":
            del records[record_id]
            return self.answer(200, {"id": record_id})
        if self.command in ("POST", "PUT", "PATCH"):
            old = records.get(record_id, {}) if self.command == "PATCH" else {}
            record = {"proxied": False, "ttl": 1, "comment": None, "tags": [], "settings": {}, "proxiable": False, "meta": {},
                      "created_on": "2026-01-01T00:00:00Z", "modified_on": "2026-01-01T00:00:00Z", **old, **given, "zone": zone}
            error = problem(zone, record, record_id)
            if error:
                return self.answer(400, error=error)
            record_id = record_id or uuid.uuid4().hex
            records[record_id] = {**record, "id": record_id}
        self.answer(200, {k: v for k, v in records[record_id].items() if k != "zone"})

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = handle_one

    def log_message(self, *_args):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()
