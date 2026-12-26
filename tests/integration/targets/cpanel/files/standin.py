# Copyright (c) 2026, ArabyHost <support@arabyhost.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

"""A stand-in for the part of cPanel's API that this collection uses, in the words of cPanel 134.

It keeps the home of one account in a folder and one DNS zone in memory. Only the tests use it.
Usage: standin.py <port> <home> <certificate> <key>
"""

from __future__ import annotations

import base64
import json
import os
import re
import ssl
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs

HOME = ""
ZONE = "example.com"
DAY = 86400


def b64(text):
    return base64.b64encode(text.encode()).decode()


class Zone:
    def __init__(self):
        self.serial = 2026122601
        self.records = [
            ["example.com.", "SOA", 86400, ["ns1.example.net.", "admin.example.net.", "", "3600", "1800", "1209600", "86400"]],
            ["example.com.", "NS", 86400, ["ns1.example.net."]],
            ["example.com.", "A", 14400, ["203.0.113.5"]],
            ["example.com.", "MX", 14400, ["0", "example.com."]],
            ["www", "CNAME", 14400, ["example.com."]],
            ["example.com.", "TXT", 14400, ["v=spf1 +a +mx ~all"]],
            ["default._domainkey", "TXT", 14400, ["v=DKIM1; k=rsa; p=AAAA", "BBBB"]],
        ]

    def rows(self):
        yield {"line_index": 0, "type": "comment", "text_b64": b64("; Zone file for example.com")}
        yield {"line_index": 1, "type": "control", "text_b64": b64("$TTL 14400")}
        for number, (name, kind, ttl, data) in enumerate(self.records):
            data = [str(self.serial) if kind == "SOA" and place == 2 else part for place, part in enumerate(data)]
            yield {"line_index": number + 10, "type": "record", "dname_b64": b64(name), "record_type": kind, "ttl": ttl, "data_b64": [b64(d) for d in data]}

    def edit(self, form):
        if form.get("zone") != ZONE:
            raise ValueError(f"You do not have access to the zone `{form.get('zone')}`.")
        if str(form.get("serial")) != str(self.serial):
            raise ValueError(f"The given serial number ({form.get('serial')}) does not match the zone's serial number ({self.serial}).")
        changes = {kind: [json.loads(v) for k, v in form.items() if re.fullmatch(kind + r"-\d+", k)] for kind in ("add", "edit", "remove")}
        if not any(changes.values()):
            raise ValueError("You must provide at least one change to the DNS zone.")
        records = dict(enumerate(self.records, 10))
        for change in changes["edit"]:
            records[change["line_index"]] = self.record(change)
        for line in changes["remove"]:
            del records[line]
        self.records = list(records.values()) + [self.record(change) for change in changes["add"]]
        self.serial += 1
        return {"new_serial": str(self.serial)}

    @staticmethod
    def record(change):
        if any(len(part) > 255 for part in change["data"]) or not all(isinstance(part, str) for part in change["data"]):
            raise ValueError("A string in a TXT record holds at most 255 bytes.")
        name = change["dname"]
        # cPanel writes the names of a zone in their short form
        short = name[: -len(ZONE) - 2] if name.endswith(f".{ZONE}.") else name
        return [short, change["record_type"], change["ttl"], change["data"]]


zone = Zone()


def certificates():
    def host(name, days, **more):
        certificate = {"not_after": str(int(time.time() + days * DAY + 3600)), "is_self_signed": "0", "is_autossl": "1", "domains": [name, f"www.{name}"],
                       "issuer.organizationName": "Let's Encrypt", "issuer.commonName": "YR2"}
        return {"servername": name, "fqdns": [name, f"www.{name}"], "docroot": "/home/demo/public_html", "certificate": {**certificate, **more}}

    return [host("example.com", 60), host("shop.example.com", 5), host("old.example.com", -3, is_autossl="0", is_self_signed="1")]


def inside(path):
    full = os.path.normpath(os.path.join(HOME, path.lstrip("/")))
    if full != HOME and not full.startswith(HOME + os.sep):
        raise ValueError("The source or destination path is not permitted because it resolves outside your home directory.")
    return full


def run(folder, *command):
    return subprocess.run(command, cwd=folder, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, check=False).stdout


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        with open(os.path.join(os.path.dirname(HOME), "calls"), "a", encoding="utf-8") as log:
            log.write(self.path + "\n")
        if self.headers["Authorization"] != "cpanel demo:TESTTOKEN":
            return self.answer(b"<html>Access denied</html>", 403)
        try:
            data = self.uapi(self.path[len("/execute/"):], body) if self.path.startswith("/execute/") else None
        except (ValueError, OSError) as error:
            return self.answer({"status": 0, "errors": [str(error)], "messages": None, "data": None})
        if self.path.startswith("/execute/"):
            return self.answer({"status": 1, "errors": None, "messages": None, "metadata": {}, "data": data})
        return self.answer(self.api2(self.form(body)))

    @staticmethod
    def form(body):
        return {name: values[0] for name, values in parse_qs(body.decode(), keep_blank_values=True).items()}

    def uapi(self, function, body):
        if function == "Fileman/upload_files":
            line = re.search(r"boundary=(\S+)", self.headers["Content-Type"]).group(1).encode()
            folder, upload = body.split(b"--" + line)[1:3]
            folder = folder.split(b"\r\n\r\n", 1)[1][:-2].decode()
            head, content = upload.split(b"\r\n\r\n", 1)
            name = re.search(rb'filename="([^"]+)"', head).group(1).decode()
            with open(os.path.join(inside(folder), name), "wb") as handle:
                handle.write(content[:-2])
            return {"succeeded": 1, "failed": 0, "uploads": [{"file": name, "status": 1, "reason": ""}]}
        form = self.form(body)
        if function == "DNS/parse_zone":
            if form["zone"] != ZONE:
                raise ValueError(f"You do not have access to the zone `{form['zone']}`.")
            return list(zone.rows())
        if function == "DNS/mass_edit_zone":
            return zone.edit(form)
        if function == "SSL/installed_hosts":
            return certificates()
        folder = inside(form["dir"])
        if function == "Fileman/list_files":
            if not os.path.isdir(folder):
                raise ValueError(f"The directory `{folder}` does not exist.")
            return [{"file": name, "type": "dir" if os.path.isdir(os.path.join(folder, name)) else "file"} for name in sorted(os.listdir(folder))]
        if function == "Fileman/get_file_content":
            with open(os.path.join(folder, form["file"]), encoding="utf-8") as handle:
                return {"content": handle.read()}
        if function == "Fileman/save_file_content":
            with open(os.path.join(folder, form["file"]), "w", encoding="utf-8") as handle:
                handle.write(form["content"])
            return {"path": folder}
        raise ValueError(f"The function `{function}` does not exist.")

    @staticmethod
    def api2(form):
        """The File Manager of API 2: it says that all went well even when tar complained."""
        row, error = {"result": 1}, None
        operation = form.get("op") or form["cpanel_jsonapi_func"]
        try:
            if operation == "mkdir":
                os.mkdir(os.path.join(inside(form["path"]), form["name"]), int(form["permissions"], 8))
            elif operation == "compress":
                source = inside(form["sourcefiles"])
                row["output"] = run(os.path.dirname(source), "tar", "-czvf", inside(form["destfiles"]), "--", os.path.basename(source))
            elif operation == "extract":
                source, target = inside(form["sourcefiles"]), inside(form["destfiles"])
                if source.endswith(".zip"):
                    row["output"] = run(target, sys.executable, "-m", "zipfile", "-e", source, target)
                else:
                    row["output"] = run(target, "tar", "-xvzf", source)
            elif operation == "unlink":
                os.unlink(inside(form["sourcefiles"]))
        except FileExistsError:
            error = "File exists"
        except (ValueError, OSError) as problem:
            row = {"result": 0, "err": str(problem)}
        result = {"cpanelresult": {"apiversion": 2, "data": [row], "event": {"result": 1}}}
        if error:
            result["cpanelresult"]["error"] = error
        return result

    def answer(self, value, status=200):
        body = value if isinstance(value, bytes) else json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        pass


if __name__ == "__main__":
    HOME = os.path.realpath(sys.argv[2])
    server = HTTPServer(("127.0.0.1", int(sys.argv[1])), Handler)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(sys.argv[3], sys.argv[4])
    server.socket = context.wrap_socket(server.socket, server_side=True)
    server.serve_forever()
