"""python3 tests/test.py, as root on a FreeBSD machine made for it: it installs an old package, breaks a ZFS mirror made of two files
and ages the system's own version, and reads what would reach WhatsApp. ArabyBot is a stand-in on this machine.
"""
import http.server
import json
import os
import pathlib
import re
import subprocess
import tempfile
import threading
import time
import unittest

PROGRAM = pathlib.Path(__file__).resolve().parent.parent / "990.whatsapp"
HOLD = tempfile.TemporaryDirectory()
ROOT = pathlib.Path(HOLD.name)
KEY = ROOT / "key"
got, answers = [], []


class ArabyBot(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        got.append((self.path, self.headers["Authorization"], json.loads(body)))
        code, text = answers.pop(0) if answers else (200, '{"success":true}')
        self.send_response(code)
        self.end_headers()
        self.wfile.write(text.encode())

    def log_message(self, *_):
        pass


def setUpModule():
    KEY.write_text("abk_test\n")
    KEY.chmod(0o600)
    threading.Thread(target=http.server.HTTPServer(("127.0.0.1", 8099), ArabyBot).serve_forever, daemon=True).start()


def run(*arguments, env=None, **settings):
    given = {"enable": "YES", "to": "+20 100 123 4567", "name": "web1", "keyfile": str(KEY), "state": str(ROOT / "state"), "api": "http://127.0.0.1:8099/api/v1",
             "checks": "disks", "full": "101"}
    given.update(settings)
    done = subprocess.run([str(PROGRAM), *arguments], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True,
                          env=dict({"PATH": "/bin:/usr/bin"}, **{"daily_whatsapp_" + k: v for k, v in given.items()}, **(env or {})))
    return done.returncode, done.stdout


def sh(command):
    return subprocess.run(command, shell=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True, check=True).stdout


class Night(unittest.TestCase):
    def setUp(self):
        got.clear()
        answers.clear()
        subprocess.run(["rm", "-rf", str(ROOT / "state")], check=True)

    def test_silence_when_all_is_well(self):
        self.assertEqual(run(), (0, ""))
        self.assertEqual(got, [])

    def test_off(self):
        self.assertEqual(run(enable="NO", full="1"), (0, ""))

    def test_test(self):
        code, text = run("test", enable="NO")
        self.assertEqual((code, text), (0, "WhatsApp: told 2010...567\n"))
        path, key, data = got[0]
        self.assertEqual((path, key), ("/api/v1/messages/template", "Bearer abk_test"))
        self.assertEqual(data, {"to": "201001234567", "template": "server_alert", "language": "en", "variables": ["web1: the server needs you", "a test. Nothing happened."]})

    def test_full_disk_is_told_once(self):
        code, _text = run(full="1", to="201001234567,966501234567", **{"from": "+201111111111"})
        self.assertEqual(code, 1)
        self.assertEqual([x[2]["to"] for x in got], ["201001234567", "966501234567"])
        self.assertEqual(got[0][2]["from"], "201111111111")
        self.assertRegex(got[0][2]["variables"][1], r"^nearly full: /\S* \d+%")
        self.assertEqual(run(full="1"), (0, ""))
        self.assertEqual(len(got), 2)
        told = ROOT / "state/told"
        told.write_text(re.sub(r"\d+\n", "%d\n" % (time.time() - 7 * 86400), told.read_text()))
        self.assertEqual(run(full="1")[0], 1)  # a week later it is told again
        self.assertEqual(len(got), 3)

    def test_what_was_repaired_is_news_when_it_returns(self):
        self.assertEqual([run(full=x)[0] for x in ("1", "101", "1")], [1, 0, 1])
        self.assertEqual(len(got), 2)

    def test_a_message_that_did_not_go_is_tried_the_next_night(self):
        answers.append((401, '{"error_code":"INVALID_KEY"}'))
        code, text = run(full="1")
        self.assertEqual(code, 3)
        self.assertIn("2010...567 was not told", text)
        self.assertIn("INVALID_KEY", text)
        self.assertNotIn("abk_test", text)
        self.assertEqual(run(full="1")[0], 1)
        self.assertEqual(len(got), 2)

    def test_language(self):
        run(full="1", language="ar")
        run("test", language="fr_FR", name='l’hôte "b\\c"')
        self.assertEqual(got[0][2]["variables"][0], "web1: يحتاج السيرفر إلى مراجعة")
        self.assertEqual(got[1][2]["variables"][0], 'l’hôte "b\\c" : le serveur a besoin de vous')

    def test_settings_that_cannot_work(self):
        self.assertIn("no phone", run(to="")[1])
        self.assertIn("write your send key", run(keyfile=str(ROOT / "none"))[1])
        self.assertIn("no check called cpu", run(checks="disks cpu")[1])
        KEY.chmod(0o644)
        code, text = run()
        KEY.chmod(0o600)
        self.assertEqual(code, 2)
        self.assertIn("chmod 600", text)
        self.assertEqual(got, [])

    def test_restart(self):
        self.assertEqual(run(checks="restart"), (0, ""))
        self.assertEqual(run(checks="restart", env={"UNAME_r": "13.0-RELEASE"})[0], 1)
        self.assertRegex(got[0][2]["variables"][1], r"^a newer kernel \(\S+-RELEASE\S*\) waits for a restart$")

    def test_zfs(self):
        if subprocess.run(["kldstat", "-q", "-m", "zfs"], check=False).returncode:
            self.skipTest("no ZFS on this machine")
        self.assertEqual(run(checks="zfs"), (0, ""))
        sh("truncate -s 128m /tmp/d1 /tmp/d2 && zpool create sick mirror /tmp/d1 /tmp/d2 && zpool offline sick /tmp/d2")
        try:
            self.assertEqual(run(checks="zfs")[0], 1)
        finally:
            sh("zpool destroy sick")
        self.assertEqual(got[0][2]["variables"][1], "ZFS problem: sick DEGRADED")

    def test_packages(self):
        before = sh("pkg audit -Fq || true").split()
        manifest = ROOT / "manifest"
        manifest.write_text('name: nginx\nversion: "1.10.0"\norigin: www/nginx\ncomment: old\ndesc: old\nmaintainer: a@example.com\nwww: http://example.com\nprefix: /usr/local\n')
        sh("cd %s && pkg create -M manifest && pkg add -f nginx-1.10.0.pkg" % ROOT)
        try:
            self.assertEqual(run(checks="packages")[0], 1)
        finally:
            sh("pkg delete -fy nginx")
        text = got[0][2]["variables"][1]
        self.assertTrue(text.startswith("packages with known holes (%d): " % (len(set(before)) + 1)), text)
        self.assertIn("nginx-1.10.0", text)

    def test_base(self):
        program = pathlib.Path(sh("command -v freebsd-version").strip())
        real = program.read_text()
        program.write_text(re.sub(r'USERLAND_VERSION="[^"]*"', 'USERLAND_VERSION="14.0-RELEASE"', real))
        try:
            code, text = run(checks="base")
        finally:
            program.write_text(real)
        self.assertEqual(code, 1, text)
        self.assertEqual(got[0][2]["variables"][1], "a security fix waits for the system itself: 14.0-RELEASE")


if __name__ == "__main__":
    unittest.main()
