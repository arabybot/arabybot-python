"""python3 tests/test.py, on FreeBSD. The registry is a stand-in on this machine, and so is the server with the certificate."""
import datetime
import functools
import http.server
import json
import os
import pathlib
import ssl
import subprocess
import tempfile
import threading
import unittest

PROGRAM = pathlib.Path(__file__).resolve().parent.parent / "495.domains"
HOLD = tempfile.TemporaryDirectory()
ROOT = pathlib.Path(HOLD.name)
TODAY = datetime.datetime.now(datetime.timezone.utc).date()
asked = []


def day(ahead):
    return (TODAY + datetime.timedelta(days=ahead)).isoformat()


class Registry(http.server.SimpleHTTPRequestHandler):
    def log_message(self, _format, *args):
        asked.append(args[0])


def setUpModule():
    (ROOT / "domain").mkdir()
    first = {"eventAction": "registration", "eventDate": "2001-01-01T00:00:00Z"}
    seller = {"eventDate": day(900) + "T04:00:00Z", "eventAction": "registrar expiration"}
    for name, end in {"soon": 12, "today": 0, "later": 200, "gone": -4}.items():
        (ROOT / "domain" / (name + ".example")).write_text(json.dumps({"events": [first, seller, {"eventAction": "expiration", "eventDate": day(end) + "T04:00:00Z"}]}))
    (ROOT / "domain/turned.example").write_text('{\n "events" : [ {\n "eventDate" : "%sT23:59:59.0Z",\n "eventAction" : "expiration" } ] }' % day(3))
    (ROOT / "domain/silent.example").write_text(json.dumps({"events": [first, seller]}))
    (ROOT / "dns.json").write_text(json.dumps({"version": "1.0", "services": [
        [["other"], ["http://none.invalid/"]], [["test", "example"], ["https://localhost:8443/"]], [["last"], ["https://localhost:8443/no/"]]]}, indent=2))
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", str(ROOT / "key.pem"), "-out", str(ROOT / "cert.pem"),
                    "-days", "9", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], check=True, stderr=subprocess.DEVNULL)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 8443), functools.partial(Registry, directory=str(ROOT)))
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(str(ROOT / "cert.pem"), str(ROOT / "key.pem"))
    server.socket = context.wrap_socket(server.socket, server_side=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()


def run(*arguments, **settings):
    given = {"enable": "YES", "state": str(ROOT / "state"), "registries": "https://localhost:8443/dns.json"}
    given.update(settings)
    done = subprocess.run([str(PROGRAM), *arguments], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True,
                          env=dict({"PATH": "/bin:/usr/bin", "SSL_CA_CERT_FILE": str(ROOT / "cert.pem")}, **{"daily_domains_" + k: v for k, v in given.items()}))
    lines = [" ".join(x.split()) for x in done.stdout.split("\n") if x.startswith("  ")]
    return done.returncode, lines, done.stdout


class Domains(unittest.TestCase):
    def test_nothing_ends_soon(self):
        self.assertEqual(run(list="later.example")[:2], (0, []))

    def test_what_ends_soon(self):
        code, lines, text = run(list="soon.example, turned.example\nLATER.example today.example gone.example")
        self.assertEqual(code, 1, text)
        self.assertEqual(lines, ["soon.example domain ends in 12 days, on " + day(12), "turned.example domain ends in 3 days, on " + day(3),
                                 "today.example domain ends today", "gone.example domain ended on " + day(-4)])

    def test_the_limit_is_a_setting(self):
        self.assertEqual(run(list="soon.example", days="11")[:2], (0, []))
        self.assertEqual(run(list="soon.example", days="12")[0], 1)

    def test_every_name_when_asked(self):
        self.assertEqual(run(list="later.example", verbose="yes")[:2], (0, ["later.example domain ends on %s, in 200 days" % day(200)]))
        self.assertEqual(run("now", enable="NO", list="later.example")[1], ["later.example domain ends on %s, in 200 days" % day(200)])

    def test_what_cannot_be_known_is_said(self):
        code, lines, _text = run(list="silent.example nobody.example a.none name.other -x.example a..example word a;id.example $(id).example")
        self.assertEqual(code, 3)
        self.assertEqual(lines, ["silent.example its registry does not publish the date",
                                 "nobody.example no answer from the registry, or the name is not registered",
                                 "a.none the registry of .none has no public address to ask", "name.other the registry of .other has no public address to ask",
                                 "-x.example is not the name of a domain", "a..example is not the name of a domain", "word is not the name of a domain",
                                 "a;id.example is not the name of a domain", "$(id).example is not the name of a domain"])

    def test_something_ends_and_something_failed(self):
        self.assertEqual(run(list="nobody.example soon.example")[0], 1)

    def test_certificates(self):
        self.assertEqual(run(certificates="localhost:8443")[:2], (1, ["localhost:8443 certificate ends in 9 days, on " + day(9)]))
        self.assertEqual(run(certificates="localhost:8443", certificate_days="5")[:2], (0, []))
        self.assertEqual(run(certificates="localhost:1 a|b")[:2], (3, ["localhost:1 no certificate: the server did not answer", "a|b is not the name of a server"]))

    def test_off_and_empty(self):
        self.assertEqual(run(enable="NO", list="soon.example")[2], "")
        self.assertEqual(run()[0], 2)

    def test_the_list_of_registries_is_kept(self):
        state = ROOT / "kept"
        run(state=str(state), list="later.example")
        asked.clear()
        run(state=str(state), list="later.example")
        self.assertEqual([x for x in asked if "dns.json" in x], [])
        old = state / "registries"
        self.assertIn('"test" "example" https://localhost:8443/', old.read_text())
        os.utime(str(old), (1, 1))
        self.assertEqual(run(state=str(state), registries="https://localhost:8443/missing", list="soon.example")[0], 1)  # the old list is better than none


if __name__ == "__main__":
    unittest.main()
