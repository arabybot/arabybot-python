#!/usr/bin/env python3
"""Drives a real Redmine, in Docker, through its own pages and REST API, with a stand-in for ArabyBot's API.

    python3 tests/e2e.py 6.1
"""
import html.parser
import http.cookiejar
import http.server
import json
import pathlib
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

PLUGIN = pathlib.Path(__file__).resolve().parent.parent
VERSION = sys.argv[1] if len(sys.argv) > 1 else "latest"
PICTURES = "--pictures" in sys.argv
SITE = "http://127.0.0.1:8086"
KEY = "abk_test_0123456789"
PASSWORD = "trial-of-the-plugin"
CONFIG = pathlib.Path(tempfile.mkdtemp()) / "configuration.yml"

got, answer = [], {"code": 200, "body": {"success": True}}


class ArabyBot(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        got.append({"path": self.path, "key": self.headers["Authorization"], **body})
        if answer["code"] is None:
            self.close_connection = True
            return
        data = json.dumps(answer["body"]).encode()
        self.send_response(answer["code"])
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *_):
        pass


def docker(*arguments, stdin=None):
    done = subprocess.run(["docker", *arguments], capture_output=True, text=True, input=stdin)
    return done.stdout + done.stderr


def check(what, good, seen=None):
    print(("ok   " if good else "FAIL ") + what, "" if good else repr(seen)[:1800], flush=True)
    if not good:
        print(docker("logs", "--tail", "60", "rm"))
        sys.exit(1)


def sent(wait=1.5, least=0):
    """What arrived since the last look. Messages leave from a background thread, so wait for them."""
    end = time.time() + 12
    while len(got) < least and time.time() < end:
        time.sleep(0.1)
    time.sleep(wait)
    new = sorted(got, key=lambda message: message["to"])
    got.clear()
    return new


def runner(code):
    return docker("exec", "-i", "rm", "bundle", "exec", "rails", "runner", "-", stdin=code)


class Page(html.parser.HTMLParser):
    """The fields of the form with this id, or the one that holds this field."""

    def __init__(self, text):
        super().__init__()
        self.text, self.forms, self.token, self.select, self.posts = text, [], None, None, []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("name") == "csrf-token":
            self.token = a["content"]
        elif tag == "form":
            self.forms.append({"action": a.get("action", ""), "fields": {}, "types": {}})
        elif tag == "a" and a.get("data-method") == "post":
            self.posts.append(a["href"])
        elif self.forms and a.get("name"):
            fields = self.forms[-1]["fields"]
            if tag == "input" and a.get("type") in ("checkbox", "radio"):
                if "checked" in a:
                    fields[a["name"]] = a.get("value", "1")
            elif tag == "input" and a.get("type") != "submit":
                fields[a["name"]] = a.get("value") or ""
                self.forms[-1]["types"][a["name"]] = a.get("type")
            elif tag == "select":
                self.select = a["name"]
        elif tag == "option" and self.select and self.forms:
            fields = self.forms[-1]["fields"]
            if "selected" in a or self.select not in fields:
                fields[self.select] = a.get("value", "")

    def handle_endtag(self, tag):
        if tag == "select":
            self.select = None

    def form(self, field):
        return next(form for form in self.forms if field in form["fields"])


class Person:
    def __init__(self, login, key):
        self.login, self.key = login, key
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        page = self.get("/login")
        self.post(page, "/login", {**page.form("username")["fields"], "username": login, "password": PASSWORD})

    def get(self, path):
        with self.opener.open(SITE + path, timeout=60) as reply:
            return Page(reply.read().decode())

    def post(self, page, path, fields):
        data = urllib.parse.urlencode({"authenticity_token": page.token, **fields}, doseq=True).encode()
        with self.opener.open(SITE + path, data=data, timeout=60) as reply:
            return Page(reply.read().decode())

    def account(self, phone, notify):
        page = self.get("/my/account")
        fields = page.form("pref[whatsapp_phone]")["fields"]
        self.post(page, "/my/account", {**fields, "pref[whatsapp_phone]": phone, "pref[whatsapp_notify]": notify})
        return self.get("/my/account")

    def api(self, method, path, body):
        request = urllib.request.Request(SITE + path, json.dumps(body).encode(), method=method,
                                         headers={"Content-Type": "application/json", "X-Redmine-API-Key": self.key})
        with urllib.request.urlopen(request, timeout=60) as reply:
            text = reply.read().decode()
            return reply.status, json.loads(text) if text.strip() else {}


def wait_for_redmine():
    end = time.time() + 240
    while time.time() < end:
        try:
            urllib.request.urlopen(SITE + "/login", timeout=5).read()
            return
        except (urllib.error.URLError, OSError):
            if "true" not in docker("inspect", "-f", "{{.State.Running}}", "rm"):
                check("Redmine starts", False, "it stopped")
            time.sleep(1)
    check("Redmine starts", False, "no answer in 240 seconds")


def configuration(**more):
    lines = ["default:", '  whatsapp_arabybot_api: "http://host.docker.internal:8099/api/v1/messages/template"']
    CONFIG.write_text("\n".join(lines + [f'  {name}: "{value}"' for name, value in more.items()]) + "\n")
    CONFIG.chmod(0o644)


threading.Thread(target=http.server.ThreadingHTTPServer(("0.0.0.0", 8099), ArabyBot).serve_forever, daemon=True).start()
CONFIG.parent.chmod(0o755)
configuration()
docker("rm", "-f", "rm")
print(docker("run", "-d", "--name", "rm", "-p", "127.0.0.1:8086:3000", "--add-host", "host.docker.internal:host-gateway",
             "-v", f"{PLUGIN}:/usr/src/redmine/plugins/redmine_whatsapp_notifications:ro",
             "-v", f"{CONFIG.parent}:/trial:ro", "--entrypoint", "sh", f"redmine:{VERSION}", "-c",
             "cp /trial/configuration.yml config/configuration.yml; exec /docker-entrypoint.sh rails server -b 0.0.0.0")[:300])
wait_for_redmine()
print("Redmine", docker("exec", "rm", "sh", "-c", "sed -n '/MAJOR =/p;/MINOR =/p;/TINY  *=/p' lib/redmine/version.rb").split())
load = docker("exec", "-e", "REDMINE_LANG=en", "rm", "bundle", "exec", "rake", "redmine:load_default_data")
out = runner((PLUGIN / "tests/setup.rb").read_text())
lines = {line.split(" ", 1)[0]: line.split(" ", 1)[1] for line in out.splitlines() if line.startswith(("KEYS ", "IDS "))}
check("the trial's people and project are there", "KEYS" in lines and "IDS" in lines, load[-600:] + out[-1200:])
keys, ids = json.loads(lines["KEYS"]), json.loads(lines["IDS"])
people = {login: Person(login, keys[login]) for login in keys}
admin, sara, omar, nour = (people[login] for login in ("admin", "sara", "omar", "nour"))

# ---- the settings page
SETTINGS = "/settings/plugin/redmine_whatsapp_notifications"
page = admin.get("/admin/plugins")
check("the plugin is in the list, with a link to its settings", SETTINGS in page.text and "arabybot.com" in page.text, page.text[:800])
page = admin.get(SETTINGS)
form = page.form("settings[template]")
check("the key field is a password field and the template has its default name",
      form["types"].get("settings[key]") == "password" and form["fields"]["settings[template]"] == "redmine_issue", form)
check("no test button before there is a key", page.posts and not [p for p in page.posts if "whatsapp" in p], page.posts)
admin.post(page, SETTINGS, {**form["fields"], "settings[key]": KEY})
page = admin.get(SETTINGS)
check("the saved key is not shown again", KEY not in page.text and "saved, write a new one" in page.text, page.text[-3000:])
form = page.form("settings[template]")
admin.post(page, SETTINGS, {**form["fields"], "settings[language]": "en_US"})

TEST = "/whatsapp_notifications/test"
page = admin.get(SETTINGS)
check("a test button once there is a key", TEST in page.posts, page.posts)
page = admin.post(page, TEST, {})
check("the test asks for a number first", "Write your WhatsApp number in My account first" in page.text and not sent(0.5), page.text[-2000:])
page = admin.account("01001234567", "all")
check("a number without its country code is pointed out", "This number gets no messages" in page.text, page.text[-3000:])
page = admin.account("+20 100 123-4567", "all")
check("a good number is not", "This number gets no messages" not in page.text and "+20 100 123-4567" in page.text, page.text[-3000:])
page = admin.post(admin.get(SETTINGS), TEST, {})
new = sent(least=1)
check("the test goes to the administrator's own number, with the key saved before",
      "Sent to +201001234567" in page.text and len(new) == 1 and new[0]["to"] == "201001234567"
      and new[0]["key"] == f"Bearer {KEY}" and new[0]["template"] == "redmine_issue" and new[0]["language"] == "en_US"
      and new[0]["path"] == "/api/v1/messages/template" and "from" not in new[0], [new, page.text[-1500:]])
try:
    sara.post(sara.get("/my/account"), TEST, {})
    check("only an administrator may send a test", False, "allowed")
except urllib.error.HTTPError as refused:
    check("only an administrator may send a test", refused.code == 403 and not sent(0.5), refused.code)

# ---- issues
sara.account("+33 6 12 34 56 78", "all")
omar.account("٠٠٢٠١٠٠١١١٢٢٢٣", "mine")
page = nour.get("/my/account")
check("WhatsApp is off until a person turns it on", page.form("pref[whatsapp_phone]")["fields"]["pref[whatsapp_notify]"] == "none", page.forms)

status, made = admin.api("POST", "/issues.json", {"issue": {"project_id": "website", "subject": "Fix the checkout", "priority_id": 2,
                         "description": "The button\ndoes nothing.", "assigned_to_id": ids["omar"]}})
issue = made["issue"]["id"]
new = sent(least=2)
check("a new issue reaches the two who asked, not its author and not the one who did not ask",
      status == 201 and [m["to"] for m in new] == ["201001112223", "33612345678"], new)
arabic, french = new
link = f"https://redmine.example.com/issues/{issue}"
check("in French for Sara", french["variables"] == [f"Website: Bug #{issue} Fix the checkout",
      f"La demande #{issue} a été soumise par Redmine Admin. \"The button does nothing.\" {link}"]
      or ("soumise" in french["variables"][1] and french["variables"][1].endswith(f'"The button does nothing." {link}')), french)
check("in Arabic for Omar", any("\u0600" <= c <= "\u06ff" for c in arabic["variables"][1]) and arabic["variables"][1].endswith(link), arabic)

nour.api("PUT", f"/issues/{issue}.json", {"issue": {"status_id": 2, "notes": "Looking at it\n\nnow", "done_ratio": 40}})
new = sent(least=2)
admin_message = [m for m in new if m["to"] == "201001234567"]
check("an update says who, what changed and the words, on one line",
      len(new) == 3 and admin_message and admin_message[0]["variables"][1].startswith(f"Issue #{issue} has been updated by Nour Trial: Status changed from New to In Progress; % Done changed from 0 to 40 ")
      and '"Looking at it now"' in admin_message[0]["variables"][1] and f"{link}#change-" in admin_message[0]["variables"][1]
      and not any("\n" in v for m in new for v in m["variables"]), new)

admin.api("PUT", f"/issues/{issue}.json", {"issue": {"assigned_to_id": ids["nour"]}})
new = sent(least=1)
check("once it is somebody else's, Omar hears nothing", [m["to"] for m in new] == ["33612345678"], new)
admin.api("PUT", f"/issues/{issue}.json", {"issue": {"notes": "@omar can you look?"}})
new = sent(least=2)
check("unless he is mentioned", [m["to"] for m in new] == ["201001112223", "33612345678"], new)
nour.api("PUT", f"/issues/{issue}.json", {"issue": {"notes": "The customer's phone is private, @omar", "private_notes": True}})
new = sent(least=2)
check("a private note goes only to those who may read it", [m["to"] for m in new] == ["201001112223", "201001234567"], new)

long = "word " * 400
admin.api("PUT", f"/issues/{issue}.json", {"issue": {"subject": "S" * 250, "notes": long}})
new = sent(least=1)
check("long texts are cut to what a template takes", new and len(new[0]["variables"][0]) <= 200 and len(new[0]["variables"][1]) <= 700
      and new[0]["variables"][1].count("…") >= 1, new)

# ---- reminders, sent by the daily task before it ends
admin.api("PUT", f"/issues/{issue}.json", {"issue": {"subject": "Fix the checkout", "assigned_to_id": ids["omar"], "due_date": time.strftime("%Y-%m-%d", time.gmtime(time.time() + 86400))}})
sent(least=2)
out = docker("exec", "rm", "bundle", "exec", "rake", "redmine:send_reminders", "days=7")
new = sent(0.3)
check("the reminder task sends before it ends", len(new) == 1 and new[0]["to"] == "201001112223" and f"#{issue} Fix the checkout" in new[0]["variables"][1]
      and new[0]["variables"][0].endswith(": 1")
      and "https://redmine.example.com/issues?" in new[0]["variables"][1], [new, out[-1500:]])
out = runner(f"issue = Issue.find({issue}); Mailer.with_synched_deliveries {{ Mailer.with_deliveries(false) {{ Mailer.deliver_issue_add(issue) }} }}; puts 'DONE'")
check("nothing is sent where Redmine itself is told to send nothing", "DONE" in out and not sent(0.5), out)
out = runner(f"issue = Issue.find({issue}); Mailer.with_synched_deliveries {{ Mailer.deliver_issue_add(issue) }}; puts 'DONE'")
new = sent(0.5)
check("and it is sent otherwise", "DONE" in out and len(new) == 2, [out, new])

# ---- refusals
answer.update(code=422, body={"success": False, "error_code": "TEMPLATE", "message": "القالب غير معتمد", "message_en": "The template is not approved."})
status, _ = admin.api("POST", "/issues.json", {"issue": {"project_id": "website", "subject": "Second", "priority_id": 2}})
sent(least=1)
log = docker("logs", "rm") + docker("exec", "rm", "sh", "-c", "cat log/production.log 2>/dev/null")
check("a refusal leaves the work alone and gives its reason in the log",
      status == 201 and "WhatsApp: message to 3361...678 not sent: ArabyBot answered HTTP 422. The template is not approved." in log, log[-2500:])
page = admin.post(admin.get(SETTINGS), TEST, {})
check("and on the settings page", "Not sent: ArabyBot answered HTTP 422. The template is not approved." in page.text, page.text[-1500:])
answer.update(code=None)
status, _ = admin.api("POST", "/issues.json", {"issue": {"project_id": "website", "subject": "Third", "priority_id": 2}})
sent(least=1)
log = docker("logs", "rm") + docker("exec", "rm", "sh", "-c", "cat log/production.log 2>/dev/null")
check("so does a service that does not answer", status == 201 and "ArabyBot could not be reached" in log, log[-2500:])
check("the log never holds the key or a whole number", KEY not in log and not [n for n in ("201001112223", "33612345678") if n in log], "found")
answer.update(code=200, body={"success": True})

# ---- an administrator edits a person
page = admin.get(f"/users/{ids['nour']}/edit")
fields = page.form("pref[whatsapp_phone]")["fields"]
admin.post(page, f"/users/{ids['nour']}", {**fields, "pref[whatsapp_phone]": "+966501234567", "pref[whatsapp_notify]": "all"})
admin.api("PUT", f"/issues/{issue}.json", {"issue": {"notes": "For everyone"}})
new = sent(least=3)
check("an administrator can write a person's number", "966501234567" in [m["to"] for m in new], new)

if PICTURES:
    from playwright.sync_api import sync_playwright

    (PLUGIN / "screenshots").mkdir(exist_ok=True)
    with sync_playwright() as play:
        browser = play.chromium.launch()
        for name, login, path, frame in [("settings", "admin", SETTINGS, "#content"), ("my-account", "nour", "/my/account", "#content .splitcontentright"),
                                         ("my-account-ar", "omar", "/my/account", "#content .splitcontentright"),
                                         ("my-account-phone", "sara", "/my/account", None)]:
            view = {"width": 390, "height": 844} if frame is None else {"width": 1180, "height": 900}
            tab = browser.new_context(viewport=view, device_scale_factor=2).new_page()
            tab.goto(SITE + "/login")
            tab.fill("#username", login)
            tab.fill("#password", PASSWORD)
            tab.press("#password", "Enter")
            tab.wait_for_url(lambda url: "/login" not in url)
            tab.goto(SITE + path)
            if frame:
                tab.locator(frame).first.screenshot(path=PLUGIN / f"screenshots/{name}.png")
            else:
                tab.locator("#pref_whatsapp_phone").scroll_into_view_if_needed()
                tab.screenshot(path=PLUGIN / f"screenshots/{name}.png")
        browser.close()

# ---- the key outside the database, then encrypted in it
configuration(database_cipher_key="a-trial-cipher-key")
docker("restart", "rm")
wait_for_redmine()
page = admin.get(SETTINGS)
admin.post(page, SETTINGS, {**page.form("settings[template]")["fields"], "settings[key]": KEY + "_2", "settings[from]": "+20 2 1234 5678"})
out = runner("puts Setting.plugin_redmine_whatsapp_notifications['key']")
check("with Redmine's cipher key set, the key is encrypted in the database", "aes-256-cbc:" in out and KEY not in out, out)
admin.post(admin.get(SETTINGS), TEST, {})
new = sent(least=1)
check("and still works, from the number chosen", len(new) == 1 and new[0]["key"] == f"Bearer {KEY}_2" and new[0].get("from") == "20212345678", new)
page = admin.get(SETTINGS)
admin.post(page, SETTINGS, {**page.form("settings[template]")["fields"], "settings[remove_key]": "1"})
page = admin.get(SETTINGS)
check("the key can be removed", TEST not in page.posts and "abk_" in page.text, page.posts)
configuration(whatsapp_arabybot_key=KEY + "_3")
docker("restart", "rm")
wait_for_redmine()
page = admin.get(SETTINGS)
check("a key in configuration.yml hides the field", "settings[key]" not in page.form("settings[template]")["fields"] and KEY not in page.text
      and "Read from config/configuration.yml" in page.text, page.text[-2500:])
admin.post(page, TEST, {})
new = sent(least=1)
check("and is the one used", len(new) == 1 and new[0]["key"] == f"Bearer {KEY}_3", new)
print("all good on Redmine", VERSION)
