"""Installs the program beside a real NUT the way the README says, takes the power of its dummy UPS away and gives it back,
and reads what would reach WhatsApp. Run as root on a machine made for it: python3 tests/e2e.py
"""
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import threading
import time

HERE = pathlib.Path(__file__).resolve().parent.parent
NUT = pathlib.Path("/etc/nut")
got = []


class ArabyBot(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode())["variables"])
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"success":true}')

    def log_message(self, *_):
        pass


def run(*command):
    print("$", *command, flush=True)
    done = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True)
    print(done.stdout.rstrip()[-1500:], flush=True)
    return done


def wait(count, seconds=60):
    until = time.time() + seconds
    while time.time() < until and len(got) < count:
        time.sleep(0.2)
    time.sleep(2)
    print("messages:", json.dumps(got, ensure_ascii=False), flush=True)
    assert len(got) == count, (len(got), count)


def ups(status, charge, runtime=2280):
    text = "ups.status: %s\nbattery.charge: %d\nbattery.runtime: %d\nups.mfr: Dummy\nups.model: Office\n" % (status, charge, runtime)
    (NUT / "office.dev").write_text(text)
    print("== the UPS now says", status, charge, flush=True)


threading.Thread(target=http.server.HTTPServer(("127.0.0.1", 8099), ArabyBot).serve_forever, daemon=True).start()
print(subprocess.run(["upsmon", "-V"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True).stdout)

shutil.copy(str(HERE / "nut-whatsapp"), "/usr/local/bin/nut-whatsapp")
os.chmod("/usr/local/bin/nut-whatsapp", 0o755)
(NUT / "whatsapp.conf").write_text("""key = abk_test
to = 201001234567
template = server_alert
name = Cairo office
wait = 6
api = http://127.0.0.1:8099/api/v1
""")
(NUT / "nut.conf").write_text("MODE=standalone\n")
(NUT / "ups.conf").write_text("[office]\n  driver = dummy-ups\n  port = office.dev\n  mode = dummy-once\n  desc = dummy\n")
(NUT / "upsd.conf").write_text("LISTEN 127.0.0.1 3493\n")
(NUT / "upsd.users").write_text("[monitor]\n  password = secret\n  upsmon primary\n")
(NUT / "upsmon.conf").write_text("""MONITOR office@localhost 1 monitor secret primary
MINSUPPLIES 1
SHUTDOWNCMD "touch /tmp/the-end"
POLLFREQ 2
POLLFREQALERT 1
HOSTSYNC 5
DEADTIME 10
POWERDOWNFLAG /etc/killpower
FINALDELAY 3
NOTIFYCMD /usr/local/bin/nut-whatsapp
""" + "".join("NOTIFYFLAG %s SYSLOG+EXEC\n" % x for x in ("ONLINE", "ONBATT", "LOWBATT", "FSD", "COMMOK", "COMMBAD", "SHUTDOWN", "REPLBATT", "NOCOMM")))
ups("OL", 100)
for path in NUT.iterdir():
    shutil.chown(str(path), "root", "nut")
    path.chmod(0o640)

settings = run("runuser", "-u", "nut", "--", "nut-whatsapp", "test")
assert settings.returncode == 0
wait(1)

# systemd would start a second driver for the same UPS as soon as ups.conf changes, and the two would push each other out
UNITS = ["nut-monitor", "nut-server", "nut-driver-enumerator.path", "nut-driver-enumerator.service", "nut-driver@office"]
run("systemctl", "mask", "--now", *UNITS)
run("upsdrvctl", "start")
run("upsd")
time.sleep(3)
run("upsc", "office@localhost")
run("upsmon")
time.sleep(6)
wait(1)

ups("OB DISCHRG", 92)
time.sleep(4)
ups("OL CHRG", 91)
time.sleep(8)
wait(1)  # a flicker of four seconds: nobody is told

ups("OB DISCHRG", 90)
wait(2)
assert got[1][0] == "Cairo office: power cut" and "Battery 90%. Time left: 38 min." in got[1][1], got[1]
ups("OL CHRG", 71)
wait(3)
assert got[2][0] == "Cairo office: the power is back" and got[2][1].endswith("Battery 71%."), got[2]

ups("OB RB DISCHRG", 60)
wait(5)
assert sorted(title for title, _details in got[3:5]) == ["Cairo office: power cut", "Cairo office: the UPS needs a new battery"], got[3:]

ups("OB LB DISCHRG", 9, 60)  # the battery is nearly empty: upsmon shuts this server down
wait(7)
assert [title for title, _details in got[5:]] == ["Cairo office: the battery is low", "Cairo office: the server is shutting down"], got[5:]
until = time.time() + 30
while not pathlib.Path("/tmp/the-end").exists() and time.time() < until:
    time.sleep(0.5)
assert pathlib.Path("/tmp/the-end").exists(), "upsmon did not shut down"
print("memory:", pathlib.Path("/var/lib/nut/whatsapp.json").read_text())

ups("OL CHRG", 30)  # the power is back and the server starts: upsmon says nothing, the line in cron does
time.sleep(4)
assert run("runuser", "-u", "nut", "--", "nut-whatsapp", "boot").returncode == 0
wait(8)
assert got[7][0] == "Cairo office: the power is back" and got[7][1].endswith("Battery 30%."), got[7]
print("ALL GOOD")
