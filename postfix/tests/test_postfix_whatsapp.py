import http.server
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import unittest

TOOL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "postfix-whatsapp")
MAIL = b"Subject: Disk almost full\nMessage-ID: <1@example.com>\nContent-Type: text/plain; charset=utf-8\n\nweb1 is at 93%.\n\nFree: 14 GB\n-- \nroot\n"


class Api(http.server.BaseHTTPRequestHandler):
    got, answers = [], {}

    def log_message(self, *_args):
        pass

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode())
        Api.got.append((self.path, self.headers["Authorization"], data))
        code, body = Api.answers.get(data["to"], (200, {"success": True}))
        self.send_response(code)
        if code == 302:
            self.send_header("Location", "/elsewhere")
        body = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class Gateway(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.HTTPServer(("127.0.0.1", 0), Api)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        Api.got, Api.answers = [], {}

    def run_tool(self, recipient="oncall@wa.example", mail=MAIL, extra="template = server_alert\n", people="oncall = 201001234567\n", options=(), mode=0o640, key="abk_test"):
        with tempfile.NamedTemporaryFile("w", suffix=".ini", delete=False) as file:
            file.write("[arabybot]\nkey = %s\napi = http://127.0.0.1:%d\n%s[people]\n%s" % (key, self.server.server_port, extra, people))
        os.chmod(file.name, mode)
        try:
            done = subprocess.run([sys.executable, TOOL, "--config", file.name] + list(options) + [recipient], input=mail, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        finally:
            os.unlink(file.name)
        self.assertEqual(done.stderr, b"")
        self.assertNotIn(b"abk_test", done.stdout)

        return done.returncode, done.stdout.decode()

    def test_template(self):
        code, said = self.run_tool()
        self.assertEqual((code, said), (0, "2010...567 sent"))
        path, key, data = Api.got[0]
        self.assertEqual((path, key), ("/messages/template", "Bearer abk_test"))
        self.assertEqual(data["variables"], ["Disk almost full", "web1 is at 93%.; Free: 14 GB"])
        self.assertTrue(re.match(r"^postfix-[0-9a-f]{32}$", data["reference"]))

    def test_plain_text_without_a_template(self):
        self.run_tool(extra="")
        self.assertEqual(Api.got[0][0], "/messages/text")
        self.assertEqual(Api.got[0][2]["text"], "Disk almost full\n\nweb1 is at 93%.\n\nFree: 14 GB")

    def test_the_reference_stays_the_same_for_the_same_mail_only(self):
        self.run_tool()
        self.run_tool(mail=b"Received: from elsewhere\n" + MAIL)
        self.run_tool(mail=MAIL.replace(b"93", b"94"))
        first, again, other = (data["reference"] for _, _, data in Api.got)
        self.assertEqual(first, again)
        self.assertNotEqual(first, other)

    def test_people(self):
        self.assertEqual(self.run_tool("stranger@wa.example")[0], 67)
        self.assertEqual(self.run_tool("201112223334@wa.example")[0], 67)
        self.assertEqual(self.run_tool("201112223334@wa.example", extra="any_number = yes\n")[0], 0)
        self.assertEqual(self.run_tool("ONCALL@wa.example", people="oncall = +20 100 123 4567, 00966501234567, 201001234567\n")[0], 0)
        self.assertEqual([data["to"] for _, _, data in Api.got], ["201112223334", "201001234567", "966501234567"])
        self.assertEqual(self.run_tool(people="oncall = 0100123\n")[0], 75)

    def test_who_may_send(self):
        for options, extra, code in ((("--client", "127.0.0.1"), "", 0), (("--client", "::1"), "", 0), (("--client", "unknown"), "", 0), (("--client", "203.0.113.9"), "", 77),
                                     (("--client", "10.1.2.3"), "clients = 10.0.0.0/8, 192.0.2.15\n", 0), (("--client", "10.1.2.3"), "clients = 10.0.0/8\n", 75),
                                     (("--sender", "a@example.com"), "senders = @example.com\n", 0), (("--sender", "a@evil-example.com"), "senders = @example.com\n", 77), (("--sender", ""), "senders = @example.com\n", 77)):
            with self.subTest(options=options, extra=extra):
                self.assertEqual(self.run_tool(options=options, extra=extra)[0], code)

    def test_answers(self):
        for status, body, code in ((202, {}, 0), (500, {"error_code": "server_error", "message_en": "Try again."}, 75), (401, {"error_code": "invalid_key", "message_en": "No."}, 75), (429, b"slow", 75),
                                   (422, {"error_code": "template_not_found", "message_en": "No template."}, 69), (302, b"", 69), (503, b"<html>", 75)):
            with self.subTest(status):
                Api.got, Api.answers = [], {"201001234567": (status, body)}
                self.assertEqual(self.run_tool()[0], code)
                self.assertEqual(len(Api.got), 1)

    def test_one_of_two_fails(self):
        Api.answers = {"201001234567": (422, {"error_code": "opted_out", "message_en": "Opted out."}), "966501234567": (500, b"")}
        code, said = self.run_tool(people="oncall = 201001234567, 966501234567, 971501234567\n")
        self.assertEqual((code, len(Api.got)), (75, 3))
        self.assertIn("HTTP 500", said)

    def test_no_server(self):
        self.assertEqual(self.run_tool(extra="api = http://127.0.0.1:9\n".replace("api", "from = 201001234567\n#api"))[0], 0)
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "w.ini")
            with open(path, "w") as file:
                file.write("[arabybot]\nkey = abk_test\napi = http://127.0.0.1:9\n[people]\noncall = 201001234567\n")
            os.chmod(path, 0o600)
            self.assertEqual(subprocess.run([sys.executable, TOOL, "--config", path, "oncall@x"], input=MAIL, stdout=subprocess.PIPE).returncode, 75)

    def test_configuration(self):
        code, said = self.run_tool(mode=0o644)
        self.assertEqual(code, 75)
        self.assertIn("chmod 640", said)
        self.assertEqual(self.run_tool(key="")[0], 75)
        self.assertEqual(subprocess.run([sys.executable, TOOL, "--config", "/nowhere.ini", "a@b"], input=MAIL, stdout=subprocess.PIPE).returncode, 75)
        self.assertEqual(Api.got, [])

    def test_mails(self):
        html = b'Subject: =?utf-8?B?2LfZhNioINis2K/ZitiV?=\nContent-Type: text/html\n\n<style>p{}</style><p>Total:&nbsp;<b>480</b> EGP</p><p>Paid</p>'
        self.run_tool(mail=html)
        self.assertEqual(Api.got[0][2]["variables"][1], "Total: 480 EGP; Paid")
        arabic = "Subject: x\nContent-Type: text/plain; charset=windows-1256\n\nالنسخة لم تكتمل".encode("windows-1256")
        self.run_tool(mail=arabic)
        self.assertEqual(Api.got[1][2]["variables"][1], "النسخة لم تكتمل")
        self.run_tool(mail=b"Subject: long\n\n" + b"word " * 3000)
        self.assertLessEqual(len(Api.got[2][2]["variables"][1]), 600)
        self.assertEqual(self.run_tool(mail=b"From: a@b\n\n")[0], 65)
        files = b'Subject: s\nMIME-Version: 1.0\nContent-Type: multipart/mixed; boundary=b\n\n--b\nContent-Type: text/plain\n\nhello\n--b\nContent-Type: application/pdf\nContent-Disposition: attachment; filename="in\n voice.pdf"\n\nx\n--b--\n'
        self.run_tool(mail=files)
        self.assertEqual(Api.got[-1][2]["variables"][1], "hello; Attached to the mail: in voice.pdf")

    def test_dry_run_sends_nothing(self):
        code, said = self.run_tool(options=("--dry-run",))
        self.assertEqual((code, json.loads(said)[0]["to"], Api.got), (0, "201001234567", []))


if __name__ == "__main__":
    unittest.main()
