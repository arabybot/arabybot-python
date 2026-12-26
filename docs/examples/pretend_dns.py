"""A DNS for one zone, for the tutorial. It answers over HTTP like the real resolvers, with what stands in records.txt."""

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ZONE = "example.com"
NUMBERS = {"A": 1, "CNAME": 5, "SOA": 6, "TXT": 16, "AAAA": 28, "CAA": 257}


class Resolver(BaseHTTPRequestHandler):
    def do_GET(self):
        question = parse_qs(urlsplit(self.path).query)
        name, asked = question["name"][0], question["type"][0]
        answers = []
        for line in Path("records.txt").read_text().splitlines():
            owner, kind, value = line.split(maxsplit=2)
            if owner == name and kind in (asked, "CNAME"):
                answers.append({"name": owner, "type": NUMBERS[kind], "data": value})
        zone = {"name": ZONE, "type": NUMBERS["SOA"], "data": "ns.example.com. host.example.com. 1 7200 900 1209600 300"}
        body = json.dumps({"Status": 0, "Answer": answers, "Authority": [zone]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/dns-json")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


Path("records.txt").touch()
print("Answering on http://127.0.0.1:8053 for", ZONE)
HTTPServer(("127.0.0.1", 8053), Resolver).serve_forever()
