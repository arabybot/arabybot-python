"""A stand-in for ArabyBot's API on this machine, and an Airflow connection that points to it."""

import json
import os
import pathlib
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

DAGS = pathlib.Path(__file__).parent / "dags"
os.environ["AIRFLOW__CORE__DAGS_FOLDER"] = str(DAGS)


class FakeArabyBot(HTTPServer):
    def __init__(self):
        super().__init__(("127.0.0.1", 0), Handler)
        self.requests = []
        self.references = {}
        self.refused = set()

    @property
    def sent(self):
        return [body for method, _, body in self.requests if method == "POST"]


class Handler(BaseHTTPRequestHandler):
    def _answer(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _known_key(self):
        if self.headers.get("Authorization") == "Bearer abk_test":
            return True
        self._answer(401, {"ok": False, "error": "INVALID_KEY", "message": "The key is wrong."})
        return False

    def do_GET(self):
        self.server.requests.append(("GET", self.path, None))
        if self._known_key():
            self._answer(200, {"ok": True, "name": "tests"})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.requests.append(("POST", self.path, body))
        if not self._known_key():
            return
        if body["to"] in self.server.refused:
            self._answer(422, {"ok": False, "error": "BAD_PHONE", "message": "Not a phone number."})
            return
        known = self.server.references
        duplicate = body["reference"] in known
        number = known.setdefault(body["reference"], 9000 + len(known))
        self._answer(200, {"ok": True, "id": number, "status": "accepted", "duplicate": duplicate})

    def log_message(self, *args):
        pass


@pytest.fixture
def arabybot(monkeypatch):
    server = FakeArabyBot()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}"
    connection = {"conn_type": "arabybot", "password": "abk_test", "extra": {"from": "966500000000", "base_url": url}}
    monkeypatch.setenv("AIRFLOW_CONN_ARABYBOT_DEFAULT", json.dumps(connection))
    connection["password"] = "abk_wrong"
    monkeypatch.setenv("AIRFLOW_CONN_WRONG_KEY", json.dumps(connection))
    monkeypatch.setenv("AIRFLOW_CONN_NO_KEY", json.dumps({"conn_type": "arabybot", "extra": {"base_url": url}}))
    yield server
    server.shutdown()
    server.server_close()
