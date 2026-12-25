#!/usr/bin/env python3
"""Drives a real Nextcloud, in Docker, as an administrator, two people and a phone, with a stand-in for ArabyBot's API.

    pip install playwright && playwright install chromium
    python3 tests/e2e.py 35 [--pictures]
"""
import base64
import http.server
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

APP = pathlib.Path(__file__).resolve().parent.parent
VERSION = sys.argv[1]
PICTURES = "--pictures" in sys.argv
SITE = "http://localhost:8086"
KEY = "abk_test_0123456789"
PASSWORD = "a-Long-Pass-4-tests"

got, answer = [], {"code": 200, "status": "APPROVED"}


class ArabyBot(http.server.BaseHTTPRequestHandler):
    def reply(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers["Authorization"] != f"Bearer {KEY}":
            return self.reply(401, {"error": {"message": "bad key"}})
        self.reply(200, {"templates": [{"name": "nextcloud_notification", "language": "en", "status": answer["status"]}]})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        got.append({"key": self.headers["Authorization"], **body})
        self.reply(answer["code"], {"id": "m1"} if answer["code"] < 300 else {"error": {"message": "slow down"}})

    def log_message(self, *_):
        pass


def docker(*arguments):
    done = subprocess.run(["docker", *arguments], capture_output=True, text=True)
    return done.stdout + done.stderr


def occ(*arguments, env=()):
    return docker("exec", "-u", "www-data", *[x for e in env for x in ("-e", e)], "nc", "php", "occ", *arguments)


def check(what, good, seen=None):
    print(("ok   " if good else "FAIL ") + what, "" if good else repr(seen)[:1500], flush=True)
    if not good:
        print(docker("exec", "nc", "sh", "-c", "tail -n 25 data/nextcloud.log | cut -c1-1500"))
        sys.exit(1)


def sent():
    """Runs the background jobs, as cron does, and gives the messages that went out."""
    docker("exec", "-u", "www-data", "nc", "php", "-f", "cron.php")
    new = got[:]
    got.clear()
    return new


def ocs(user, method, address, **fields):
    request = urllib.request.Request(f"{SITE}/ocs/v2.php/{address}?format=json", urllib.parse.urlencode(fields).encode(), {
        "Authorization": "Basic " + base64.b64encode(f"{user}:{PASSWORD}".encode()).decode(), "OCS-APIRequest": "true"}, method=method)
    with urllib.request.urlopen(request, timeout=60) as page:
        return json.load(page)["ocs"]["data"]


def comment(user, file, text):
    """Over WebDAV, as the Files app does it."""
    request = urllib.request.Request(f"{SITE}/remote.php/dav/comments/files/{file}", json.dumps({"actorType": "users", "verb": "comment", "message": text}).encode(), {
        "Authorization": "Basic " + base64.b64encode(f"{user}:{PASSWORD}".encode()).decode(), "Content-Type": "application/json"}, method="POST")
    urllib.request.urlopen(request, timeout=60).close()


def sign_in(browser, user, **options):
    page = browser.new_context(viewport={"width": 1280, "height": 860}, **options).new_page()
    page.on("pageerror", lambda e: problems.append(str(e)) if "notifications_whatsapp" in (e.stack or "") else None)
    page.goto(f"{SITE}/index.php/login")
    page.fill("#user", user)
    page.fill("#password", PASSWORD)
    page.keyboard.press("Enter")
    page.wait_for_url(re.compile(r"/apps/"), timeout=60000)
    return page


def picture(page, selector, name):
    if PICTURES:
        page.wait_for_timeout(1200)
        page.locator(selector).evaluate("e => { e.style.scrollMarginTop = '70px'; e.scrollIntoView(); }")
        page.wait_for_timeout(300)
        page.screenshot(path=str(APP / "screenshots" / f"{name}.png"))


api = http.server.ThreadingHTTPServer(("0.0.0.0", 0), ArabyBot)
threading.Thread(target=api.serve_forever, daemon=True).start()
problems = []
copy = pathlib.Path(tempfile.mkdtemp()) / "notifications_whatsapp"
shutil.copytree(APP, copy, ignore=shutil.ignore_patterns(".git", "tests", "dist", "screenshots"))
docker("rm", "-f", "nc")
print(docker("run", "-d", "--name", "nc", "-p", "8086:80", "--add-host", "host.docker.internal:host-gateway",
             "-e", "SQLITE_DATABASE=nc", "-e", "NEXTCLOUD_ADMIN_USER=admin", "-e", f"NEXTCLOUD_ADMIN_PASSWORD={PASSWORD}",
             f"nextcloud:{VERSION}-apache").strip()[-120:])
for _ in range(90):
    if "installed: true" in occ("status"):
        break
    time.sleep(2)
print(re.search(r"versionstring: .*", occ("status"))[0])
docker("cp", str(copy), "nc:/var/www/html/custom_apps/")
docker("exec", "nc", "chown", "-R", "www-data:", "/var/www/html/custom_apps")
for person, name in (("sara", "Sara Adel"), ("omar", "Omar Nabil")):
    occ("user:add", "--password-from-env", "--display-name", name, person, env=[f"OC_PASS={PASSWORD}"])
occ("group:add", "sales")
occ("group:adduser", "sales", "sara")
occ("background:cron")
occ("app:disable", "firstrunwizard")
occ("config:system:set", "allow_local_remote_servers", "--value=true", "--type=boolean")
occ("config:system:set", "overwrite.cli.url", f"--value={SITE}")
occ("config:system:set", "ratelimit.protection.enabled", "--value=false", "--type=boolean")
check("the app turns on", "enabled" in occ("app:enable", "notifications_whatsapp"), occ("app:enable", "notifications_whatsapp"))
occ("config:app:set", "notifications_whatsapp", "api", "--lazy", f"--value=http://host.docker.internal:{api.server_port}")
sent()

with sync_playwright() as play:
    browser = play.chromium.launch()

    # ------------------------------------------------------------ the administrator
    admin = sign_in(browser, "admin")
    admin.goto(f"{SITE}/index.php/settings/admin/notifications")
    form = admin.locator("#nw-admin")
    note = form.locator(".nw-answer.nw-good, .nw-answer.nw-bad")

    def save(expected, **fields):
        for name, value in fields.items():
            form.locator(f"[name={name}]").fill(value)
        form.get_by_role("button", name="Save and check").click()
        note.filter(has_text=expected).wait_for(timeout=20000)

    save("Write the send key first")
    save("refused the key", key="abk_wrong")
    answer["status"] = "PENDING"
    save("has not approved the template", key=KEY)
    answer["status"] = "APPROVED"
    save('no template "other"', template="other")
    save('no group called "nobody"', template="nextcloud_notification", groups="nobody")
    save("Write the sending number", groups="", **{"from": "12"})
    save("The key works and the template is approved", **{"from": "", "messagesADay": "50"})
    check("the administrator's page checks the key, the template, the groups and the number", True)
    picture(admin, "#nw-admin", "admin")
    admin.reload()
    check("the key is never shown again", KEY not in admin.content() and form.locator("[name=key]").input_value() == "", None)
    check("the key is encrypted", KEY not in docker("exec", "nc", "sh", "-c", "grep -a -c abk_test data/nc.db; grep -a abk_test data/nc.db | head -c 300"))

    # ------------------------------------------------------------ a person and their phone
    omar = sign_in(browser, "omar")
    omar.goto(f"{SITE}/index.php/settings/user/notifications")
    number = omar.locator("#nw-number")

    def ask(phone, expected):
        number.locator("[name=phone]").fill(phone)
        number.locator("button[type=submit]").click()
        number.locator(".nw-answer").filter(has_text=expected).wait_for(timeout=20000)

    ask("0100", "with its country code")
    check("a wrong number sends nothing", got == [], got)
    ask("+20 100 123 4567", "Open its link on your phone")
    check("the link goes to the number", len(got) == 1 and got[0]["to"] == "201001234567" and got[0]["key"] == f"Bearer {KEY}" and got[0]["template"] == "nextcloud_notification", got)
    link = re.search(r"http\S+/confirm/\S+", got[0]["variables"][1])[0]
    got.clear()
    occ("notification:generate", "omar", "Too early")
    check("nothing goes to a number before it is confirmed", sent() == [], got)

    phone = browser.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True).new_page()
    phone.goto(link[:-3] + "AAA")
    check("a wrong link confirms nothing", "does not work any more" in phone.content(), phone.content()[:900])
    phone.goto(link)
    phone.get_by_text("The notifications of Omar Nabil").wait_for()
    omar.reload()
    check("opening the link is not enough", "Waiting for you" in omar.locator("#nw-personal").inner_text(), omar.locator("#nw-personal").inner_text())
    picture(phone, ".nw-confirm", "confirm")
    phone.get_by_role("button", name="Yes, send them here").click()
    phone.get_by_text("will come to your WhatsApp").wait_for()
    phone.goto(link)
    check("the link works once", "does not work any more" in phone.content())
    omar.reload()
    check("the number is confirmed", "Confirmed. Up to 50 messages a day" in omar.locator("#nw-personal").inner_text(), omar.locator("#nw-personal").inner_text())
    names = omar.locator("#nw-sources label").all_inner_texts()
    check("the apps that send notifications are listed", len(names) >= 5 and any("shar" in n.lower() for n in names), names)
    picture(omar, "#nw-personal", "personal")

    # ------------------------------------------------------------ real notifications
    file = ocs("sara", "POST", "apps/files_sharing/api/v1/shares", path="/Readme.md", shareType="0", shareWith="omar")["file_source"]
    sent()
    comment("sara", file, "@omar can you look at the\nsecond page?")
    print("BELL", [n["subject"] for n in ocs("omar", "GET", "apps/notifications/api/v2/notifications")])
    print("JOBS", occ("background-job:list", "--limit=80", "--output=json")[-1500:])
    print("LOG", docker("exec", "nc", "sh", "-c", "grep -a -i whatsapp data/nextcloud.log | cut -c1-1800 | tail -n 4"))
    print("CRON", docker("exec", "-u", "www-data", "nc", "php", "-f", "cron.php", "--", "--verbose")[-1500:])
    new = sent()
    check("a mention is passed on, once", len(new) == 1 and "Sara Adel" in new[0]["variables"][0] and "Readme.md" in new[0]["variables"][0], new)
    check("with the text and the link, in one line", "second page?" in new[0]["variables"][1] and "http" in new[0]["variables"][1] and "\n" not in "".join(new[0]["variables"]), new)
    check("nothing is sent twice", sent() == [], got)

    omar.locator("#nw-sources input[value=comments]").uncheck()
    omar.locator("#nw-sources .nw-answer.nw-good").wait_for()
    comment("sara", file, "@omar and the third")
    check("an app that was turned off stays silent", sent() == [], got)
    omar.reload()
    check("the choice is kept", not omar.locator("#nw-sources input[value=comments]").is_checked())

    ocs("omar", "PUT", "apps/user_status/api/v1/user_status/status", statusType="dnd")
    occ("notification:generate", "omar", "Not now")
    check("do not disturb is respected", sent() == [], got)
    ocs("omar", "PUT", "apps/user_status/api/v1/user_status/status", statusType="online")

    occ("notification:generate", "omar", "Backup finished", "--long-message", "All 214 files\nare   safe.")
    new = sent()
    check("two lines become one", len(new) == 1 and new[0]["variables"][0] == "Backup finished" and "All 214 files are safe." in new[0]["variables"][1], new)

    # ------------------------------------------------------------ a bad moment, then the daily most
    answer["code"] = 429
    occ("notification:generate", "omar", "Try me again")
    first = sent()
    waiting = occ("background-job:list", "--class", "OCA\\NotificationsWhatsApp\\BackgroundJob\\SendMessage", "--output=json")
    check("a busy moment is kept for later", len(first) == 1 and len(json.loads(waiting)) == 1, waiting)
    answer["code"] = 200
    occ("background-job:execute", "--force-execute", str(json.loads(waiting)[0]["id"]))
    new = sent()
    check("and tried again with the same reference", len(new) == 1 and new[0]["reference"] == first[0]["reference"], (first, new))
    save("The key works", messagesADay="3")
    occ("notification:generate", "omar", "One too many")
    check("the most messages a day is kept", sent() == [], got)

    # ------------------------------------------------------------ groups, the command, deleting
    save("The key works", groups="sales", messagesADay="50")
    occ("notification:generate", "omar", "Not in the group")
    check("only the chosen groups", sent() == [], got)
    omar.reload()
    check("others do not see the form", omar.locator("#nw-personal").count() == 0)
    check("the command sets a number", "201112223334" in occ("notifications_whatsapp:number", "sara", "+20 111 222 3334"))
    occ("notification:generate", "sara", "Hello Sara")
    new = sent()
    check("and it gets messages", len(new) == 1 and new[0]["to"] == "201112223334", new)
    check("the command refuses a wrong number", "country code" in occ("notifications_whatsapp:number", "sara", "12"))

    occ("user:setting", "sara", "core", "lang", "ar")
    sara = sign_in(browser, "sara", locale="ar")
    sara.goto(f"{SITE}/index.php/settings/user/notifications")
    text = sara.locator("#nw-personal").inner_text()
    check("Arabic", "رقمك على واتساب" in text and "Confirm" not in text, text)
    picture(sara, "#nw-personal", "arabic")
    sara.locator("#nw-forget").click()
    sara.locator("#nw-number .nw-answer.nw-good").wait_for()
    occ("notification:generate", "sara", "After deleting")
    check("a deleted number gets nothing", sent() == [], got)
    check("nothing is left of it", "No number" in occ("notifications_whatsapp:number", "sara"))
    check("no errors in the browser", problems == [], problems)
    browser.close()

log = docker("exec", "nc", "sh", "-c", "grep -a '\"app\":\"notifications_whatsapp\"' data/nextcloud.log")
check("nothing in the log names the key or a whole number", KEY not in log and "201001234567" not in log, log)
check("no exceptions of ours in the log", "Exception" not in log, log)
docker("rm", "-f", "nc")
