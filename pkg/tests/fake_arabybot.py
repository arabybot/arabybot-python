"""A stand-in for ArabyBot's send API: writes every request to a file, one JSON object per line."""

import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.seen.append({"path": self.path, "key": self.headers.get("Authorization"), "body": body})
        if self.server.log:
            with open(self.server.log, "a", encoding="utf-8") as f:
                f.write(json.dumps(self.server.seen[-1]) + "\n")
        if body["template"] == "not_approved":
            self.answer(422, {"ok": False, "error_code": "TEMPLATE_NOT_APPROVED", "message_en": "The template is not approved."})
        else:
            self.answer(200, {"ok": True, "id": 1, "status": "accepted", "duplicate": False})

    def answer(self, status, data):
        raw = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *args):
        pass


def start(port=0, log=None):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.seen, server.log = [], log
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


if __name__ == "__main__":
    start(int(sys.argv[1]), sys.argv[2])
    threading.Event().wait()
