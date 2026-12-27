"""Runs real builds with the jar, against a stand-in for ArabyBot's API."""
import http.server
import json
import os
import pathlib
import subprocess
import tempfile
import threading
import unittest

JAR = pathlib.Path(__file__).resolve().parent.parent / "build" / "ant-whatsapp.jar"
BUILD = """<?xml version="1.0" encoding="UTF-8"?>
<project name="shop" default="hello" xmlns:wa="antlib:com.arabybot.ant">
  <property name="release" value="2.4"/>
  <target name="hello"><echo message="hello"/></target>
  <target name="broken"><fail message="Tests failed: 3 of &quot;120&quot;"/></target>
  <target name="template">
    <wa:whatsapp api="${api}" keyfile="${key}" to="${to}" template="build_result" language="ar" from="+20 100 000 0000">
      <variable value="Release ${release}"/>
      <variable value="  تم النشر&#10;بنجاح "/>
      <variable value=""/>
    </wa:whatsapp>
  </target>
  <target name="text"><wa:whatsapp api="${api}" to="${to}">Release ${release} is "live"
second line</wa:whatsapp></target>
  <target name="careful"><wa:whatsapp api="${api}" keyfile="${key}" to="${to}" failonerror="false">hi</wa:whatsapp></target>
  <target name="empty"><wa:whatsapp api="${api}" keyfile="${key}" to="${to}"/></target>
</project>
"""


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


class Builds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), ArabyBot)
        cls.api = "http://127.0.0.1:%d/v1" % cls.server.server_address[1]
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        ArabyBot.answers, ArabyBot.got = [], []
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = pathlib.Path(folder.name)
        (self.folder / "build.xml").write_text(BUILD, encoding="utf-8")
        self.key = self.folder / "key"
        self.key.write_text("abk_test\n")

    def ant(self, *arguments, env=None):
        done = subprocess.run(["ant", "-lib", str(JAR), "-Dapi=" + self.api, "-Dkey=" + str(self.key), *arguments], cwd=self.folder,
                              capture_output=True, text=True, env={**os.environ, **(env or {})})
        self.assertNotIn("abk_", done.stdout + done.stderr)
        return done.returncode, done.stdout + done.stderr

    def listen(self, *arguments, env=None):
        return self.ant("-listener", "com.arabybot.ant.WhatsAppListener", "-Dwhatsapp.api=" + self.api, "-Dwhatsapp.to=201001234567",
                        "-Dwhatsapp.keyfile=key", *arguments, env=env)

    # the task

    def test_template(self):
        code, told = self.ant("template", "-Dto=00201001234567, +966 50 123 4567,201001234567")
        self.assertEqual(code, 0, told)
        self.assertIn("WhatsApp message sent to 2 phones", told)
        path, key, body = ArabyBot.got[0]
        self.assertEqual((path, key), ("/v1/messages/template", "Bearer abk_test"))
        reference = body.pop("reference")
        self.assertRegex(reference, r"^ant-[0-9a-f-]{36}$")
        self.assertEqual(body, {"to": "201001234567", "from": "201000000000", "template": "build_result", "language": "ar",
                                "variables": ["Release 2.4", "تم النشر بنجاح", "-"]})
        self.assertEqual(ArabyBot.got[1][2]["to"], "966501234567")

    def test_text_and_key_from_the_environment(self):
        code, told = self.ant("text", "-Dto=201001234567", env={"ARABYBOT_SEND_KEY": "abk_env"})
        self.assertEqual(code, 0, told)
        path, key, body = ArabyBot.got[0]
        self.assertEqual((path, key, body["text"]), ("/v1/messages/text", "Bearer abk_env", 'Release 2.4 is "live"\nsecond line'))

    def test_a_refusal_stops_the_build_once(self):
        ArabyBot.answers = [(403, {"error_code": "NOT_ALLOWED", "message_en": "This number is not \"yours\"."})]
        code, told = self.ant("template", "-Dto=201001234567")
        self.assertEqual((code, len(ArabyBot.got)), (1, 1))
        self.assertIn('...4567: NOT_ALLOWED: This number is not "yours".', told)
        self.assertNotIn("201001234567", told)

    def test_failonerror_false(self):
        ArabyBot.answers = [(403, {})]
        code, told = self.ant("careful", "-Dto=201001234567")
        self.assertEqual(code, 0, told)
        self.assertIn("was not sent. ...4567: HTTP 403", told)

    def test_a_short_failure_is_tried_again_with_the_same_reference(self):
        ArabyBot.answers = [(503, {})]
        code, told = self.ant("template", "-Dto=201001234567")
        self.assertEqual((code, len(ArabyBot.got)), (0, 2), told)
        self.assertEqual(ArabyBot.got[0][2], ArabyBot.got[1][2])

    def test_no_redirect_carries_the_key(self):
        ArabyBot.answers = [(302, {})]
        code, _ = self.ant("template", "-Dto=201001234567")
        self.assertEqual((code, len(ArabyBot.got)), (1, 1))

    def test_mistakes(self):
        for arguments, reason in ((["template", "-Dto=12"], "12 is not a phone number"), (["template", "-Dto= , "], "no phone to send to"),
                                  (["empty", "-Dto=201001234567"], "Give <whatsapp> a template"),
                                  (["template", "-Dto=201001234567", "-Dkey=nothing"], "cannot be read"),
                                  (["template", "-Dto=201001234567", "-Dapi=http://example.com/v1"], "must begin with https://")):
            code, told = self.ant(*arguments)
            self.assertEqual(code, 1, told)
            self.assertIn(reason, told)
        self.assertEqual(ArabyBot.got, [])

    # the listener

    def test_a_failed_build(self):
        code, told = self.listen("broken", "-Dwhatsapp.template=build_result")
        self.assertEqual(code, 1)
        body = ArabyBot.got[0][2]
        self.assertEqual(body["variables"][0], "BUILD FAILED: shop")
        self.assertRegex(body["variables"][1], r'^build\.xml line 5: Tests failed: 3 of "120"; after \d+ s$')

    def test_a_good_build_is_quiet(self):
        self.assertEqual(self.listen("hello")[0], 0)
        self.assertEqual(ArabyBot.got, [])

    def test_always(self):
        code, told = self.listen("hello", "-Dwhatsapp.on=always")
        self.assertEqual(code, 0, told)
        self.assertRegex(ArabyBot.got[0][2]["text"], r"^BUILD SUCCESSFUL: shop\n\nafter \d+ s$")

    def test_success_only(self):
        self.listen("broken", "-Dwhatsapp.on=success")
        self.assertEqual(ArabyBot.got, [])

    def test_the_result_never_changes(self):
        ArabyBot.answers = [(403, {"error_code": "INVALID_KEY", "message_en": "The key is wrong."})]
        code, told = self.listen("hello", "-Dwhatsapp.on=always")
        self.assertEqual(code, 0)
        self.assertIn("was not sent. ...4567: INVALID_KEY: The key is wrong.", told)


if __name__ == "__main__":
    unittest.main()
