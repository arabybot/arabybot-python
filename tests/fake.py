"""Stands in for the two WhatsApp APIs. Keeps what it was sent in /tmp/sent.json, and refuses numbers that end in 000."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

sent = []


class Api(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        key = self.headers["Authorization"]
        sent.append({"path": self.path, "key": key, "body": body})
        json.dump(sent, open("/tmp/sent.json", "w"))
        refused = body["to"].endswith("000")
        answer = {"error": {"message": f"Not allowed with {key}"}} if refused else {"success": True}
        self.send_response(400 if refused else 200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(answer).encode())


HTTPServer(("127.0.0.1", 8099), Api).serve_forever()
