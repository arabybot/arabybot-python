"""python3 -m unittest discover -s tests: the program against a stand-in for ArabyBot and a stand-in for upsc."""
import http.server
import importlib.machinery
import importlib.util
import json
import os
import pathlib
import subprocess
import tempfile
import threading
import time
import unittest

HERE = pathlib.Path(__file__).resolve().parent.parent
PROGRAM = str(HERE / "nut-whatsapp")
loader = importlib.machinery.SourceFileLoader("nut_whatsapp", PROGRAM)
loader.sourcefile = PROGRAM
spec = importlib.util.spec_from_loader("nut_whatsapp", loader)
nut = importlib.util.module_from_spec(spec)
loader.exec_module(nut)


class ArabyBot(http.server.BaseHTTPRequestHandler):
    got, answers = [], []

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode())
        code, body = self.answers.pop(0) if self.answers else (200, {"success": True})
        self.got.append((self.path, self.headers["Authorization"], data, code))
        self.send_response(code)
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def log_message(self, *_):
        pass


server = http.server.HTTPServer(("127.0.0.1", 0), ArabyBot)
threading.Thread(target=server.serve_forever, daemon=True).start()


class Case(unittest.TestCase):
    def setUp(self):
        ArabyBot.got.clear()
        ArabyBot.answers.clear()
        self.box = tempfile.TemporaryDirectory()
        self.addCleanup(self.box.cleanup)
        self.folder = pathlib.Path(self.box.name)
        self.upsc({"battery.charge": "92", "battery.runtime": "2280", "ups.status": "OB DISCHRG"})
        self.write()

    def upsc(self, values):
        lines = "".join('[ "$2" = "%s" ] && echo "%s" && exit 0\n' % pair for pair in values.items())
        path = self.folder / "upsc"
        path.write_text("#!/bin/sh\n" + lines + "echo 'Error: Variable not supported by UPS' >&2; exit 1\n")
        path.chmod(0o755)

    def write(self, mode=0o640, **more):
        given = {"key": "abk_test", "to": "201001234567", "template": "server_alert", "name": "Cairo office", "wait": "0.4",
                 "state": str(self.folder / "state.json"), "api": "http://127.0.0.1:%d/api/v1" % server.server_port}
        given.update(more)
        path = self.folder / "whatsapp.conf"
        path.write_text("# a comment\n" + "".join("%s = %s\n" % (name.rstrip("_"), value) for name, value in given.items() if value is not None),
                        encoding="utf-8")
        path.chmod(mode)

    def start(self, kind=None, text="", ups="office@localhost"):
        environment = dict(os.environ, PATH="%s:%s" % (self.folder, os.environ["PATH"]), TZ="Africa/Cairo")
        environment.pop("NOTIFYTYPE", None)
        if kind:
            environment.update(NOTIFYTYPE=kind, UPSNAME=ups)
        return subprocess.Popen([PROGRAM, "--settings", str(self.folder / "whatsapp.conf")] + ([text] if text else []), env=environment,
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)

    def run_(self, *arguments, **named):
        process = self.start(*arguments, **named)
        out = process.communicate(timeout=30)[0]
        return process.returncode, out

    def values(self):
        return [data.get("variables", data.get("text")) for _path, _key, data, code in ArabyBot.got if code == 200]

    def cut(self, began):
        (self.folder / "state.json").write_text(json.dumps({"out": {"office@localhost": began}}))


class Cuts(Case):
    def test_a_cut_is_told_after_the_wait_and_its_end_too(self):
        code, out = self.run_("ONBATT", "UPS office@localhost on battery")
        self.assertEqual(code, 0, out)
        (title, details), = self.values()
        self.assertEqual(title, "Cairo office: power cut")
        self.assertRegex(details, r"^Since \d\d:\d\d\. Battery 92%\. Time left: 38 min\.$")
        self.upsc({"battery.charge": "71", "ups.status": "OL CHRG"})
        self.assertEqual(self.run_("ONLINE")[0], 0)
        title, details = self.values()[1]
        self.assertEqual(title, "Cairo office: the power is back")
        self.assertRegex(details, r"^It was out from \d\d:\d\d to \d\d:\d\d, 1 min\. Battery 71%\.$")
        path, key, data, _code = ArabyBot.got[0]
        self.assertEqual((path, key, data["to"], data["template"], data["language"]),
                         ("/api/v1/messages/template", "Bearer abk_test", "201001234567", "server_alert", "en"))

    def test_a_flicker_tells_nobody(self):
        self.write(wait="1")
        cut = self.start("ONBATT")
        time.sleep(0.4)
        self.assertEqual(self.run_("ONLINE")[0], 0)
        cut.communicate(timeout=20)
        self.assertEqual(ArabyBot.got, [])

    def test_a_second_cut_right_after_a_flicker_is_told_once(self):
        self.write(wait="1.2")
        first = self.start("ONBATT")
        time.sleep(0.4)
        self.run_("ONLINE")
        time.sleep(0.2)
        second = self.start("ONBATT")
        first.communicate(timeout=20)
        second.communicate(timeout=20)
        self.assertEqual(len(ArabyBot.got), 1)

    def test_the_network_comes_later(self):
        ArabyBot.answers.extend([(503, {}), (429, {})])
        code, out = self.run_("ONBATT")
        self.assertEqual((code, len(ArabyBot.got), len(self.values())), (0, 3, 1), out)
        self.assertEqual(len({data["reference"] for _path, _key, data, _code in ArabyBot.got}), 1)

    def test_no_more_tries_once_the_power_is_back(self):
        ArabyBot.answers.extend([(503, {})])
        self.write(wait="0.3")
        cut = self.start("ONBATT")
        time.sleep(1.2)
        self.run_("ONLINE")
        out = cut.communicate(timeout=20)[0]
        self.assertIn("the news is old", out)
        self.assertEqual([title for title, _details in self.values()], ["Cairo office: the power is back"])

    def test_a_long_cut_in_arabic(self):
        self.write(language="ar", name="مكتب القاهرة")
        self.upsc({"battery.charge": "43", "ups.status": "OL"})
        self.cut(time.time() - 7920)
        self.run_("ONLINE")
        title, details = self.values()[0]
        self.assertEqual(title, "مكتب القاهرة: عادت الكهرباء")
        self.assertRegex(details, r"^استمر الانقطاع من [\d: -]+ إلى \d\d:\d\d، ومدته: ساعتان و12 دقيقة\. شحن البطارية 43%\.$")

    def test_after_a_shutdown_the_start_tells_that_the_power_is_back(self):
        self.upsc({"battery.charge": "30", "ups.status": "OL CHRG"})
        self.cut(time.time() - 3 * 3600)
        code, out = self.run_(text="boot")
        self.assertEqual(code, 0, out)
        self.assertRegex(self.values()[0][1], r", 3 h\. Battery 30%\.$")
        self.run_(text="boot")
        self.assertEqual(len(ArabyBot.got), 1)

    def test_a_power_that_was_never_away_tells_nobody(self):
        self.assertEqual(self.run_("ONLINE")[0], 0)
        self.assertEqual(self.run_(text="boot")[0], 0)
        self.assertEqual(ArabyBot.got, [])


class Others(Case):
    def test_the_shutdown_is_told_once(self):
        self.run_("LOWBATT")
        self.run_("FSD")
        self.run_("SHUTDOWN", ups="")
        self.assertEqual([title for title, _details in self.values()],
                         ["Cairo office: the battery is low", "Cairo office: the server is shutting down"])

    def test_the_shutdown_never_waits_for_a_dead_network(self):
        ArabyBot.answers.extend([(503, {})] * 3)
        began = time.time()
        self.run_("FSD")
        self.assertLess(time.time() - began, 5)
        self.assertEqual(len(ArabyBot.got), 1)

    def test_repeated_events_are_told_once(self):
        for _ in range(2):
            self.run_("REPLBATT")
            self.run_("NOCOMM")
        self.run_("COMMOK")
        self.assertEqual([title for title, _details in self.values()], ["Cairo office: the UPS needs a new battery",
                         "Cairo office: no contact with the UPS", "Cairo office: the UPS answers again"])

    def test_any_other_event_goes_in_nuts_own_words(self):
        self.run_("BYPASS", "UPS office@localhost: on bypass\n(powered, not protecting)")
        self.assertEqual(self.values()[0], ["Cairo office: a message from the UPS", "UPS office@localhost: on bypass (powered, not protecting)"])

    def test_a_test_reaches_every_phone_and_works_without_a_template(self):
        self.write(to="+20 100 123 4567, 00966501234567,201001234567", template=None, language="fr")
        code, out = self.run_(text="test")
        self.assertEqual(code, 0, out)
        self.assertEqual([data["to"] for _path, _key, data, _code in ArabyBot.got], ["201001234567", "966501234567"])
        self.assertEqual(ArabyBot.got[0][0], "/api/v1/messages/text")
        self.assertIn("un essai", self.values()[0])
        self.assertNotIn("1234567", out)

    def test_what_arabybot_refuses_is_said_and_not_repeated(self):
        ArabyBot.answers.append((422, {"error_code": "template_not_found", "message_en": "No approved template has this name."}))
        code, out = self.run_(text="test")
        self.assertEqual((code, len(ArabyBot.got)), (2, 1))
        self.assertIn("template_not_found: No approved template has this name.", out)

    def test_settings_that_cannot_work(self):
        for given, said in (({"mode": 0o644}, "chmod 640"), ({"key": "secret"}, "abk_"), ({"to": ""}, "no phone"), ({"to": "123"}, "country code"),
                            ({"wait": "soon"}, "number of seconds"), ({"phone": "1"}, "no setting called phone")):
            self.write(**given)
            code, out = self.run_(text="test")
            self.assertEqual(code, 2)
            self.assertIn(said, out)
            self.assertNotIn("Traceback", out)
        self.assertEqual(self.run_()[0], 2)

    def test_a_damaged_memory_does_not_stop_a_message(self):
        (self.folder / "state.json").write_text('{"out": {"office')
        self.assertEqual(self.run_("ONBATT")[0], 0)
        self.assertEqual(len(self.values()), 1)


class Words(unittest.TestCase):
    def test_durations(self):
        self.assertEqual([nut.lasting(x, "en") for x in (5, 60, 3600, 4320, 100000)], ["1 min", "1 min", "1 h", "1 h 12 min", "27 h 47 min"])
        self.assertEqual([nut.lasting(x * 60, "ar") for x in (1, 2, 5, 11, 60, 125, 180, 671, 102 * 60)],
                         ["دقيقة", "دقيقتان", "5 دقائق", "11 دقيقة", "ساعة", "ساعتان و5 دقائق", "3 ساعات", "11 ساعة و11 دقيقة", "102 ساعة"])

    def test_every_language_has_every_sentence(self):
        for language, words in nut.WORDS.items():
            self.assertEqual(set(words), set(nut.WORDS["en"]), language)
            for name, text in words.items():
                self.assertEqual(text.count("%s"), nut.WORDS["en"][name].count("%s"), (language, name))


if __name__ == "__main__":
    unittest.main()
