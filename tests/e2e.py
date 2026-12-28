"""Installs the program beside a real clamd the way the README says, scans infected files and reads what would reach WhatsApp.
Run as root on a machine made for it: python3 tests/e2e.py
"""
import http.server
import json
import os
import pathlib
import pwd
import shutil
import subprocess
import threading
import time

HERE = pathlib.Path(__file__).resolve().parent.parent
EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"
PLACE = pathlib.Path("/tmp/e2e")
EVENT = "VirusEvent /usr/local/bin/clamav-whatsapp --to 201001234567 --template clamav_find --name web1"
got = []


class ArabyBot(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"])).decode()))
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"success":true}')

    def log_message(self, *_):
        pass


def run(*command, **options):
    print("$", *command, flush=True)
    return subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, universal_newlines=True, **options)


def infected(name):
    path = PLACE / name
    path.write_text(EICAR)
    path.chmod(0o644)
    return str(path)


def wait(count, seconds=30):
    until = time.time() + seconds
    while time.time() < until and len(got) < count:
        time.sleep(0.1)
    time.sleep(1)
    print("messages:", json.dumps(got, ensure_ascii=False), flush=True)
    assert len(got) == count, (len(got), count)


debian = pathlib.Path("/etc/clamav/clamd.conf").exists()
settings = pathlib.Path("/etc/clamav/clamd.conf" if debian else "/etc/clamd.d/scan.conf")
systemd = pathlib.Path("/run/systemd/system").exists()
user = next(line.split()[1] for line in settings.read_text().splitlines() if line.startswith("User "))
group = pwd.getpwnam(user).pw_gid
print("clamd runs as", user, "| settings", settings, "| systemd", systemd)

threading.Thread(target=http.server.HTTPServer(("127.0.0.1", 8099), ArabyBot).serve_forever, daemon=True).start()
shutil.rmtree(str(PLACE), ignore_errors=True)
PLACE.mkdir(mode=0o755)
for old in pathlib.Path("/var/lib/clamav").glob("*.c?d"):
    old.unlink()
pathlib.Path("/var/lib/clamav/e2e.ndb").write_text("Test.Eicar:0:*:%s\n" % EICAR.encode().hex())  # one signature loads in a second

# as the README says
shutil.copy(str(HERE / "clamav-whatsapp"), "/usr/local/bin/clamav-whatsapp")
os.chmod("/usr/local/bin/clamav-whatsapp", 0o755)
key = pathlib.Path("/etc/clamav-whatsapp.key")
key.write_text("abk_test\n")
os.chown(str(key), 0, group)
key.chmod(0o640)
folder = pathlib.Path("/var/spool/clamav-whatsapp")
folder.mkdir(exist_ok=True)
os.chown(str(folder), pwd.getpwnam(user).pw_uid, group)
folder.chmod(0o750)
lines = [line for line in settings.read_text().splitlines() if not line.startswith(("VirusEvent", "Example"))]
if not any(line.startswith("LocalSocket ") for line in lines):
    lines.append("LocalSocket /run/clamd.scan/clamd.sock")
settings.write_text("\n".join([*lines, EVENT + " --gather 3 --every 3 --api http://127.0.0.1:8099/v1", ""]))


def start():
    if systemd:
        drop = pathlib.Path("/etc/systemd/system/clamav-daemon.service.d")
        drop.mkdir(exist_ok=True)
        (drop / "e2e.conf").write_text("[Unit]\nConditionPathExistsGlob=\n")
        run("systemctl", "daemon-reload")
        run("systemctl", "restart", "clamav-daemon.socket", "clamav-daemon")
    else:
        socket = next(line.split()[1] for line in settings.read_text().splitlines() if line.startswith("LocalSocket "))
        pathlib.Path(socket).parent.mkdir(exist_ok=True, parents=True)
        os.chown(str(pathlib.Path(socket).parent), pwd.getpwnam(user).pw_uid, group)
        print(run("clamd", "-c", str(settings)).stdout)
    for _ in range(60):
        if run("clamdscan", "-c", str(settings), "--ping", "1").returncode == 0:
            return
        time.sleep(0.5)
    raise SystemExit("clamd did not start")


def scan(*arguments, **options):
    started = time.time()
    done = run("clamdscan", "-c", str(settings), "--no-summary", *arguments, **options)
    print(done.stdout[-400:], "%.1f s" % (time.time() - started))
    assert done.returncode == 1, done.returncode
    return time.time() - started


profile = pathlib.Path("/etc/apparmor.d/local/usr.sbin.clamd")
guarded = systemd and profile.exists() and pathlib.Path("/sys/kernel/security/apparmor").exists()
if guarded:
    start()
    scan(infected("before.txt"))
    time.sleep(6)
    print("without the AppArmor lines:", got)
    assert got == []
    profile.write_text(profile.read_text() + (HERE / "apparmor/usr.sbin.clamd").read_text())
    print(run("apparmor_parser", "-r", "/etc/apparmor.d/usr.sbin.clamd").stdout)
start()

print("\n== one file")
assert scan(infected("a.txt")) < 3
wait(1)
assert got[0]["variables"] == ["web1", "Test.Eicar.UNOFFICIAL", "/tmp/e2e/a.\u2060txt"], got[0]
assert got[0]["to"] == "201001234567" and got[0]["template"] == "clamav_find"

print("\n== a name that tries to run a command")
time.sleep(3)
scan(infected("$(touch hacked) `touch hacked`; touch hacked"))
wait(2)
assert "$(touch hacked)" in got[1]["variables"][2] and not list(pathlib.Path("/").glob("hacked")) and not list(PLACE.glob("hacked"))

print("\n== a folder of 60 infected files")
time.sleep(3)
many = PLACE / "many"
many.mkdir()
for number in range(60):
    infected("many/%02d.txt" % number)
scan(str(many))
until = time.time() + 40
while time.time() < until and sum(int(body["variables"][1].split()[0]) for body in got[2:] if " files" in body["variables"][1]) < 60:
    time.sleep(0.5)
print(json.dumps(got[2:], ensure_ascii=False))
assert 1 <= len(got) - 2 <= 6
assert sum(int(body["variables"][1].split()[0]) for body in got[2:]) == 60

print("\n== a file sent through the socket")
time.sleep(4)
before = len(got)
scan("--stream", infected("streamed.txt"))
wait(before + 1)
print(got[-1]["variables"])

print("\n== the nightly report and the test message, as", user)
before = len(got)
said = run("clamscan", "--no-summary", "-d", "/var/lib/clamav/e2e.ndb", str(PLACE / "a.txt")).stdout
for command in ("report", "test"):
    done = run("runuser", "-u", user, "--", "/usr/local/bin/clamav-whatsapp", command, "--to", "201001234567", "--template", "clamav_find",
               "--api", "http://127.0.0.1:8099/v1", input=said)
    print(done.stdout)
    assert done.returncode == 0
assert len(got) == before + 2
assert (folder / "waiting").read_text() == ""
if guarded:
    print(run("sh", "-c", "journalctl -k --no-pager | grep -i apparmor | grep -i DENIED | grep -E 'clam' | tail -20").stdout)
print("ALL GOOD")
