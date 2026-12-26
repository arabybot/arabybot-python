# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

"""A stand-in for ArabyBot's API. It writes what it was asked into a file and sends nothing.

Usage: standin.py <port> <file>
"""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

known = set()


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        status, answer = self.decide(data)
        with open(sys.argv[2], "a", encoding="utf-8") as log:
            log.write(json.dumps({"answered": status, **data}, ensure_ascii=False) + "\n")
        body = json.dumps(answer).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def decide(self, data):
        if self.headers["Authorization"] != "Bearer abk_test":
            return 401, {"success": False, "error_code": "INVALID_KEY", "message_en": "The API key is not valid."}
        if any("\n" in text or "  " in text for text in data["variables"]):
            return 422, {"success": False, "error_code": "INVALID_VARIABLES", "message_en": "A variable holds a line break."}
        if data["template"] == "missing":
            return 404, {"success": False, "error_code": "TEMPLATE_NOT_FOUND", "message_en": "No such template."}
        duplicate = data["reference"] in known
        known.add(data["reference"])
        if data["template"] == "busy" and not duplicate:
            return 503, {}
        return 200, {"success": True, "id": len(known), "status": "accepted", "duplicate": duplicate}

    def log_message(self, *_args):
        pass


HTTPServer(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()
