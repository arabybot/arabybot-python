"""The program as clamd calls it, against a stand-in for ArabyBot's API."""
import http.server
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import threading
import time
import unittest

PROGRAM = pathlib.Path(__file__).resolve().parent.parent / "clamav-whatsapp"
TEMPLATE = ["--template", "clamav_find", "--name", "web1"]
JOINER = "\u2060"


class ArabyBot(http.server.BaseHTTPRequestHandler):
    answers, got = [], []

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode())
        self.got.append((self.path, self.headers["Authorization"], body))
        status, answer = self.answers.pop(0) if self.answers else (200, {"success": True})
        self.send_response(status)
        if status == 302:
            self.send_header("Location", "/elsewhere")
        self.end_headers()
        self.wfile.write(json.dumps(answer).encode())

    do_GET = do_POST

    def log_message(self, *_):
        pass


class Program(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.HTTPServer(("127.0.0.1", 0), ArabyBot)
        cls.api = "http://127.0.0.1:%d/v1" % cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        ArabyBot.answers, ArabyBot.got = [], []
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.key = self.write("key", "abk_test\n", 0o600)
        self.spool = os.path.join(self.folder.name, "spool")
        os.mkdir(self.spool)

    def write(self, name, text, mode):
        path = os.path.join(self.folder.name, name)
        pathlib.Path(path).write_text(text)
        os.chmod(path, mode)

        return path

    def run_it(self, *more, to="201001234567", key=None, env=None, said=b"", gather="0.3", every="0.3"):
        arguments = ["--key-file", key or self.key, "--api", self.api, "--folder", self.spool, "--gather", gather,
                     "--every", every, "--haste", "0.01", *more] + (["--to", to] if to else [])
        started = time.time()
        # clamd gives the program its PATH and the two names, and nothing else: no HOME, no language.
        done = subprocess.run([sys.executable, str(PROGRAM), *arguments], env={"PATH": os.environ["PATH"], **(env or {})},
                              input=said, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
        self.took = time.time() - started
        text = done.stdout.decode("utf-8", "replace")
        self.assertNotIn("abk_test", text)  # the key never reaches a log

        return done.returncode, text

    def found(self, path="/srv/up/a.exe", virus="Eicar-Test-Signature", *more, **options):
        return self.run_it(*(more or TEMPLATE), env={b"CLAM_VIRUSEVENT_FILENAME": path if isinstance(path, bytes) else path.encode(),
                                                     b"CLAM_VIRUSEVENT_VIRUSNAME": virus.encode()}, **options)

    def wait(self, count, seconds=15):
        until = time.time() + seconds
        while time.time() < until and (len(ArabyBot.got) < count or self.waiting()):
            time.sleep(0.05)
        time.sleep(0.2)
        self.assertEqual(len(ArabyBot.got), count)

    def waiting(self):
        path = pathlib.Path(self.spool, "waiting")

        return path.read_text().splitlines() if path.exists() else []

    def test_one_find(self):
        self.assertEqual(self.found(), (0, ""))
        self.wait(1)
        path, key, body = ArabyBot.got[0]
        self.assertEqual((path, key), ("/v1/messages/template", "Bearer abk_test"))
        self.assertRegex(body.pop("reference"), r"^clamav-[0-9a-f]{32}$")
        self.assertEqual(body, {"to": "201001234567", "template": "clamav_find", "language": "en",
                                "variables": ["web1", "Eicar-Test-Signature", "/srv/up/a.%sexe" % JOINER]})
        self.assertEqual(self.waiting(), [])

    def test_the_scan_does_not_wait_for_the_message(self):
        self.found(gather="3")
        self.assertLess(self.took, 2)
        self.assertEqual(ArabyBot.got, [])
        self.wait(1)

    def test_many_finds_are_one_message(self):
        for number in range(40):
            self.found("/srv/up/%d.exe" % number, "Win.Trojan.A" if number % 4 else "Eicar", gather="9")
        self.wait(1, 40)
        name, what, where = ArabyBot.got[0][2]["variables"]
        self.assertEqual(what, "40 files: Win.Trojan.A (30), Eicar (10)")
        self.assertEqual(where, "/srv/up/0.%sexe, and 39 more" % JOINER)

    def test_two_at_the_same_moment_are_both_told(self):
        runs = [threading.Thread(target=self.found, args=("/srv/%d" % number,)) for number in range(12)]
        for run in runs:
            run.start()
        for run in runs:
            run.join()
        until = time.time() + 20
        while time.time() < until and self.waiting():
            time.sleep(0.05)
        time.sleep(0.3)
        told = sum(int(what.split()[0]) if " file" in what else 1 for what in (body["variables"][1] for _, _, body in ArabyBot.got))
        self.assertEqual((told, self.waiting()), (12, []))

    def test_no_second_message_before_its_time(self):
        self.found(every="3")
        self.wait(1)
        first = time.time()
        self.found("/srv/up/b.exe", every="3")
        self.wait(2)
        self.assertGreater(time.time() - first, 2)

    def test_a_failure_keeps_the_find_for_the_next_message(self):
        ArabyBot.answers = [(401, {"error_code": "INVALID_KEY", "message_en": "This key does not work."})]
        self.found()
        time.sleep(1.5)
        self.assertEqual((len(ArabyBot.got), len(self.waiting())), (1, 1))
        self.found("/srv/up/b.exe")
        self.wait(2)
        self.assertEqual(ArabyBot.got[1][2]["variables"][1], "2 files: Eicar-Test-Signature")
        self.assertEqual(self.waiting(), [])

    def test_a_busy_moment_is_tried_again_with_the_same_message(self):
        ArabyBot.answers = [(503, {}), (429, {"error_code": "SLOW_DOWN", "message_en": "Slower."})]
        self.found()
        self.wait(3)
        self.assertEqual(ArabyBot.got[0], ArabyBot.got[2])

    def test_an_unconfirmed_message_does_not_go_again(self):
        ArabyBot.answers = [(202, {"error_code": "UNCERTAIN"})]
        self.found()
        self.wait(1)
        self.assertEqual(self.waiting(), [])

    def test_one_phone_that_fails_does_not_repeat_the_others(self):
        ArabyBot.answers = [(200, {}), (400, {"error_code": "INVALID_PHONE", "message_en": "No."})]
        self.found(to="201001234567,966501234567")
        self.wait(2)
        self.assertEqual(self.waiting(), [])

    def test_the_key_does_not_follow_a_redirect(self):
        ArabyBot.answers = [(302, {})]
        code, said = self.run_it("test", *TEMPLATE)
        self.assertEqual((code, len(ArabyBot.got)), (2, 1))

    def test_file_names_chosen_by_a_stranger(self):
        for path, shown in (
            ("/srv/$(touch x)`id`;\n\tNew line", "/srv/$(touch x)`id`; New line"),
            ("/srv/pay.example.com", "/srv/pay.%sexample.%scom" % (JOINER, JOINER)),
            ("/srv/\u202etxt.exe", "/srv/ txt.%sexe" % JOINER),
            ("/srv/فاتورة.exe", "/srv/فاتورة.%sexe" % JOINER),
            (b"/srv/\xff\xfe.zip", "/srv/\ufffd\ufffd.%szip" % JOINER),
            ("instream(local)", "a file that a program handed over (no path)"),
            ("stream", "a file that a program handed over (no path)"),
        ):
            ArabyBot.got = []
            self.found(path)
            self.wait(1)
            self.assertEqual(ArabyBot.got[0][2]["variables"][2], shown)
        self.found("/" + "d" * 900 + "/" + "n" * 200 + ".exe", "V" * 900)
        self.wait(2)
        self.assertTrue(all(len(value) <= 500 for value in ArabyBot.got[1][2]["variables"]))

    def test_the_other_languages(self):
        for language, what, where in (("ar", "عدد الملفات 2: X", "/a، وملفات أخرى عددها 1"), ("fr", "2 fichiers: X", "/a, et 1 de plus"),
                                      ("en_US", "2 files: X", "/a, and 1 more")):
            self.run_it("report", *TEMPLATE, "--language", language, said=b"/a: X FOUND\n/b: X FOUND\n")
            self.assertEqual(ArabyBot.got[-1][2]["variables"][1:], [what, where])
            self.assertEqual(ArabyBot.got[-1][2]["language"], language)

    def test_the_output_of_clamscan(self):
        said = "/srv/a: b.txt: Win.Test.EICAR_HDB-1 FOUND\n/srv/clean: OK\n/srv/x: Access denied ERROR\n\n----------- SCAN SUMMARY -----------\nInfected files: 1\n"
        code, told = self.run_it("report", *TEMPLATE, said=said.encode())
        self.assertEqual((code, told), (0, "1 found, sent to 2010...567\n"))
        self.assertEqual(ArabyBot.got[0][2]["variables"], ["web1", "Win.Test.EICAR_HDB-1", "/srv/a: b.%stxt" % JOINER])
        self.assertIn("nobody was told", self.run_it("report", *TEMPLATE, said=b"/srv/clean: OK\n")[1])
        self.assertEqual(len(ArabyBot.got), 1)

    def test_a_test_message_and_a_plain_text(self):
        self.assertEqual(self.run_it("test", "--name", "web1", "--from", "+20 155 000 0000"), (0, "1 found, sent to 2010...567\n"))
        path, _, body = ArabyBot.got[0]
        self.assertEqual((path, body["from"]), ("/v1/messages/text", "201550000000"))
        self.assertTrue(body["text"].startswith("ClamAV, web1\nclamav-whatsapp 1.0.0\nThis is a test."))

    def test_the_key_file_and_the_phone(self):
        for path, reason in (
            (self.write("open", "abk_test\n", 0o644), "every user of this server can read"),
            (self.write("other", "a password\n", 0o600), "must hold one send key"),
            (self.folder.name + "/none", "cannot be read"),
        ):
            code, said = self.run_it("test", *TEMPLATE, key=path)
            self.assertEqual(code, 2)
            self.assertIn(reason, said)
            self.assertNotIn("a password", said)
        self.assertIn("no phone", self.run_it("test", *TEMPLATE, to="")[1])
        self.assertIn("not a phone number", self.run_it("test", *TEMPLATE, to="sara")[1])
        self.assertEqual(ArabyBot.got, [])

    def test_a_folder_that_cannot_be_written(self):
        os.rmdir(self.spool)
        code, said = self.found()
        self.assertEqual(code, 2)
        self.assertIn("cannot be written", said)
        code, said = self.run_it(*TEMPLATE)
        self.assertEqual(code, 2)
        self.assertIn("By hand use: clamav-whatsapp test", said)


if __name__ == "__main__":
    unittest.main()
