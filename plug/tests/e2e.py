"""A real NUT with its dummy UPS, the reporter, and the page on PHP's own server.
Run as root on a machine made for it: python3 tests/e2e.py
"""
import os
import pathlib
import re
import shutil
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent.parent
NUT, SITE = pathlib.Path("/etc/nut"), pathlib.Path("/tmp/site")
ADDRESS = "http://127.0.0.1:8098/power/"
SECRET = "a-long-secret-for-tests"
server = None


def run(*command, good=0):
    done = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)
    print("$", *command, "->", done.returncode, done.stdout.strip()[-600:], flush=True)
    assert good is None or done.returncode == good, (done.returncode, good)
    return done.stdout


def ups(status, charge=92, runtime=2280):
    (NUT / "office.dev").write_text("ups.status: %s\nbattery.charge: %d\nbattery.runtime: %d\nups.load: 21\n" % (status, charge, runtime))
    until = time.time() + 40
    while time.time() < until:
        if subprocess.run(["upsc", "office@localhost", "ups.status"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout.decode().strip() == status:
            return
        time.sleep(0.5)
    raise SystemExit("the dummy UPS did not change")


def clock(ahead=0):
    """The time the page believes in."""
    pathlib.Path("/tmp/now").write_text(str(int(time.time()) + ahead))


def web(on):
    global server
    if on:
        server = subprocess.Popen(["php", "-d", "opcache.enable=0", "-d", "auto_prepend_file=/tmp/now.php", "-S", "127.0.0.1:8098", "-t", str(SITE)],
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.5)
    else:
        server.kill()
        server.wait()


def page(query=""):
    clock(ahead)
    return urllib.request.urlopen(ADDRESS + query).read().decode()


def state():
    return re.search(r'<section class="state (\w+)">.*?<strong>(.*?)</strong>(.*?)</div>', page(), re.S).groups()


def report(good=0):
    clock(ahead)
    return run("runuser", "-u", "nut", "--", "nut-power-log", good=good)


def cuts():
    return [line.split(",") for line in page("?csv=1").split("\r\n")[1:] if line]


ahead = 0
pathlib.Path("/tmp/now.php").write_text("<?php define('POWER_LOG_NOW', (int) file_get_contents('/tmp/now'));")
clock()
shutil.copytree(str(HERE / "power"), str(SITE / "power"))
config = SITE / "power/config.php"
shutil.copy(str(HERE / "computer/nut-power-log"), "/usr/local/bin/nut-power-log")
os.chmod("/usr/local/bin/nut-power-log", 0o755)
settings = NUT / "power-log.conf"
settings.write_text((HERE / "computer/power-log.conf").read_text().replace("https://example.com/power/", ADDRESS).replace("SECRET=''", "SECRET='%s'" % SECRET))
(NUT / "nut.conf").write_text("MODE=standalone\n")
(NUT / "ups.conf").write_text("[office]\n  driver = dummy-ups\n  port = office.dev\n  mode = dummy-once\n")
(NUT / "upsd.conf").write_text("LISTEN 127.0.0.1 3493\n")
(NUT / "upsd.users").write_text("")
(NUT / "office.dev").write_text("ups.status: OL\nbattery.charge: 100\nbattery.runtime: 3420\nups.load: 18\n")
for path in NUT.iterdir():
    shutil.chown(str(path), "root", "nut")
    path.chmod(0o640)
# systemd would start a second driver for the same UPS as soon as ups.conf changes, and the two would push each other out
run("systemctl", "mask", "--now", "nut-monitor", "nut-server", "nut-driver-enumerator.path", "nut-driver-enumerator.service", "nut-driver@office", good=None)
run("upsdrvctl", "start")
run("upsd")
time.sleep(3)

web(True)
assert state()[0] == "never"
assert "16 characters" in report(good=1)  # no secret yet
config.write_text(config.read_text().replace("'secret' => ''", "'secret' => '%s'" % SECRET).replace("Africa/Cairo", "UTC"))
settings.write_text(settings.read_text().replace(SECRET, "another-secret-text"))
assert "not the one" in report(good=1)
settings.write_text(settings.read_text().replace("another-secret-text", SECRET))

print("== the power is on")
report()
kind, title, _more = state()
assert (kind, title) == ("on", "The power is on") and not cuts(), (kind, title)
html = page()
assert "<bdi>100%</bdi>" in html and "<bdi>57 min</bdi>" in html and "No cut was recorded." in html

print("== the power goes")
ups("OB DISCHRG")
report()
kind, title, more = state()
assert (kind, title) == ("out", "The power is out") and len(cuts()) == 1 and cuts()[0][1] == "", (kind, title, more)

print("== it is back")
ups("OL CHRG", 71)
time.sleep(2)
report()
report()  # a second report of the same state changes nothing
assert state()[0] == "on" and len(cuts()) == 1 and cuts()[0][1] != "", cuts()

print("== a cut that takes the internet away as well")
web(False)
ups("OB DISCHRG", 50)
assert "did not take" in report(good=1)
time.sleep(3)
ups("OL CHRG", 40)
report(good=1)
web(True)
assert len(cuts()) == 1
report()
assert len(cuts()) == 2 and all(cuts()[1][:2]) and state()[0] == "on", cuts()
assert pathlib.Path("/var/lib/nut/power-log/changes").read_text() == ""

print("== the computer falls silent")
ahead = 1200
kind, title, more = state()
assert (kind, title) == ("silent", "No report") and "Last heard" in more, (kind, title, more)
assert 'class="now"' not in page()
report()
assert state()[0] == "on"
assert re.search(r'class="g"', page())

print("== what a stranger gets")
for folder in ("data/log.php", "config.php"):
    try:
        body = urllib.request.urlopen(ADDRESS + folder).read()
    except urllib.error.HTTPError as error:
        body = error.read()
    assert body == b"", (folder, body)
for headers, code in (({}, 403), ({"X-Power-Key": SECRET, "Content-Length": "30000"}, 413)):
    body = b"x" * int(headers.get("Content-Length", 9))
    try:
        urllib.request.urlopen(urllib.request.Request(ADDRESS, body, headers))
        raise SystemExit("taken")
    except urllib.error.HTTPError as error:
        assert error.code == code, (error.code, code)
strange = urllib.parse.urlencode({"status": "OL<script>", "charge": "1e999", "changes": "9 OB\n<b>\n99999999999 OB"}).encode()
urllib.request.urlopen(urllib.request.Request(ADDRESS, strange, {"X-Power-Key": SECRET}))
assert "<script" not in page() and page().rstrip().endswith("</html>")

print("== a page for those who have the key")
config.write_text(config.read_text().replace("'view' => ''", "'view' => 'night shift'"))
for query, code in (("", 404), ("?k=day", 404), ("?k[]=night+shift", 404), ("?csv=1", 404)):
    try:
        urllib.request.urlopen(ADDRESS + query)
        raise SystemExit("open: " + query)
    except urllib.error.HTTPError as error:
        assert error.code == code and error.read() == b"Nothing here.\n"
assert "?csv=1&amp;k=night%20shift" in page("?k=night+shift") and page("?csv=1&k=night%20shift").startswith("began")
report()  # the computer needs its own secret only

shown = subprocess.run("ps -eo args | grep -c '[X]-Power-Key: %s'" % SECRET, shell=True, stdout=subprocess.PIPE).stdout
print("ALL GOOD", shown)
