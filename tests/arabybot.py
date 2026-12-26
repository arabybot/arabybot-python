"""A stand-in for ArabyBot's API on this computer. It remembers what it was asked and sends nothing."""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

KEY = "abk_test"


class ArabyBot:
    def __init__(self):
        self.asked, self.sent, self.answers = [], {}, []
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                status, answer = outer.decide(self.path, self.headers, data)
                body = answer if isinstance(answer, bytes) else json.dumps(answer).encode()
                self.send_response(status)
                if status == 302:
                    self.send_header("Location", "http://127.0.0.1:9/")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *_args):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = "http://127.0.0.1:%d/api/v1/messages/template" % self.server.server_port
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def decide(self, path, headers, data):
        self.asked.append(data)
        if self.answers:
            return self.answers.pop(0)
        if path != "/api/v1/messages/template" or headers["Authorization"] != "Bearer " + KEY:
            return 401, {"success": False, "error_code": "INVALID_KEY", "message_en": "This key is not valid."}
        duplicate = data["reference"] in self.sent
        self.sent.setdefault(data["reference"], data)
        return 200, {"success": True, "id": len(self.sent), "status": "accepted", "duplicate": duplicate}

    def close(self):
        self.server.shutdown()
        self.server.server_close()
