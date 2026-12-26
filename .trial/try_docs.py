"""Runs what the documentation shows, in the order it shows it, and compares the answers.

  try_docs.py <docs folder> <work folder> <page> [<page> ...]

- a code block with a caption that is a path is written to that file ("path, at the end" adds to it)
- a `console` block: every line after "$ " is run, the lines under it have to be its output ("..." stands for anything)
- a `pycon` block: the same for Python. One interpreter stays open for a page
- comments in the page, invisible for readers:
    % run: command          runs it without showing it
    % start: command        starts it in the background, until the page ends
    % cd: folder            from here on
    % python: command       starts the interpreter of the page with it (default: python)
    % fresh                 empties the work folder
    % skip: reason          the next block is not run
    % line: file 9 10       the next block is the new line 9 of the file, and line 10 goes
Writes a copy of the pages with the real answers next to the work folder, for the ones that differ.
"""
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import time

CHILD = r'''
import sys, json, io, traceback, contextlib, codeop
try:
    from django.conf import settings
    import os
    if os.environ.get("DJANGO_SETTINGS_MODULE"):
        import django; django.setup()
except ImportError:
    pass
sys.path.insert(0, "")
space = {"__name__": "__console__"}
for line in sys.stdin:
    source = json.loads(line)
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        try:
            exec(compile(source + "\n", "<console>", "single", dont_inherit=True), space)
        except SystemExit:
            raise
        except BaseException as error:
            print("Traceback (most recent call last):\n  ...")
            print("".join(traceback.format_exception_only(error)), end="")
    sys.__stdout__.write(json.dumps(out.getvalue()) + "\n"); sys.__stdout__.flush()
'''


def matches(shown, real):
    if shown.strip("\n") == real.strip("\n"):
        return True
    if "..." not in shown:
        return False
    pattern = ".*?".join(re.escape(p) for p in shown.strip("\n").split("..."))
    return re.fullmatch(pattern, real.strip("\n"), re.S) is not None


class Page:
    def __init__(self, docs, work, name):
        self.path = os.path.join(docs, name)
        self.name, self.work, self.cwd = name, work, work
        self.children, self.python, self.command = [], None, [sys.executable, "-u", "-c", CHILD]
        self.failed = self.ran = 0
        self.line = None
        self.env = {**os.environ, "PYTHONUNBUFFERED": "1", "NO_COLOR": "1", "TERM": "dumb", "COLUMNS": "120"}

    def shell(self, command):
        done = subprocess.run(command, shell=True, cwd=self.cwd, env=self.env, text=True, executable="/bin/bash",
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=600)
        return done.returncode, done.stdout

    def ask_python(self, source):
        if self.python is None:
            self.python = subprocess.Popen(self.command, cwd=self.cwd, env=self.env, text=True, stdin=subprocess.PIPE,
                                           stdout=subprocess.PIPE, stderr=None)
        self.python.stdin.write(json.dumps(source) + "\n")
        self.python.stdin.flush()
        return json.loads(self.python.stdout.readline())

    def say(self, good, what, shown="", real=""):
        self.ran += 1
        self.failed += not good
        print(("ok    " if good else "DIFF  ") + self.name + ": " + what.split("\n")[0][:150])
        if good and "..." in shown:
            print("\n".join("      :" + l for l in real.split("\n")))
        if not good:
            print("   shown:\n" + "\n".join("      |" + l for l in shown.split("\n")))
            print("   real:\n" + "\n".join("      |" + l for l in real.split("\n")))

    def note(self, line):
        word, _, rest = line[1:].strip().partition(":")
        word, rest = word.strip(), rest.strip()
        if word == "run":
            code, out = self.shell(rest)
            print("run   %s: %s -> %d" % (self.name, rest[:120], code))
            if code:
                self.failed += 1
                print(out)
        elif word == "start":
            log = open(os.path.join(self.work, "background.log"), "a")
            self.children.append(subprocess.Popen(rest, shell=True, cwd=self.cwd, env=self.env, stdout=log, stderr=log,
                                                  start_new_session=True, executable="/bin/bash"))
            time.sleep(3)
        elif word == "cd":
            self.cwd = os.path.normpath(os.path.join(self.work, rest))
        elif word == "env":
            key, _, value = rest.partition("=")
            self.env[key] = value
        elif word == "fresh":
            shutil.rmtree(self.work, ignore_errors=True)
            os.makedirs(self.work)
            self.cwd = self.work
        elif word == "stop":
            self.stop()
        elif word == "line":
            self.line = rest.split()
        elif word == "skip":
            return "skip"
        return None

    def stop(self):
        for child in self.children:
            os.killpg(child.pid, signal.SIGTERM)
        self.children = []
        if self.python:
            self.python.stdin.close()
            self.python.wait(20)
            self.python = None

    def file(self, caption, lines):
        path, _, how = caption.partition(",")
        path = os.path.join(self.cwd, path.strip())
        os.makedirs(os.path.dirname(path), exist_ok=True)
        text = "\n".join(lines) + "\n"
        if how.strip() == "at the end":
            with open(path, "a", encoding="utf-8") as f:
                f.write("\n" + text)
        else:
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
        print("file  %s: %s" % (self.name, caption))

    def shown_only(self, script):
        """Commands whose answer the page does not print: they have to end well."""
        code, out = self.shell("set -e\n" + script)
        self.say(code == 0, script, "exit code 0", out)

    def same(self, shown, real):
        def text(path):
            # Django writes the date into a new migration
            return re.sub(r"^# Generated by .*$", "# Generated", open(path, encoding="utf-8").read(), flags=re.M)

        os.makedirs(os.environ["OUT"] + "/files", exist_ok=True)
        shutil.copy(real, os.path.join(os.environ["OUT"], "files", os.path.basename(shown)))
        given = text(shown) if os.path.exists(shown) else ""
        self.say(given == text(real), "the file " + os.path.basename(shown), given, text(real))

    def console(self, lines):
        out, i = [], 0
        while i < len(lines):
            if not lines[i].startswith("$ "):
                raise SystemExit("%s: a console block has to begin with $: %r" % (self.name, lines[i]))
            command = [lines[i][2:]]
            out.append(lines[i])
            i += 1
            while command[-1].endswith("\\"):
                command.append(lines[i][2:])
                out.append(lines[i])
                i += 1
            shown = []
            while i < len(lines) and not lines[i].startswith("$ "):
                shown.append(lines[i])
                i += 1
            _, real = self.shell("\n".join(command))
            real = real.replace("\r", "").rstrip("\n")
            good = matches("\n".join(shown), real)
            self.say(good, "$ " + command[0], "\n".join(shown), real)
            out += shown if good else real.split("\n") if real else []
        return out

    def pycon(self, lines):
        out, i = [], 0
        while i < len(lines):
            if not lines[i].startswith(">>> "):
                raise SystemExit("%s: a pycon block has to begin with >>>: %r" % (self.name, lines[i]))
            source = [lines[i][4:]]
            out.append(lines[i])
            i += 1
            while i < len(lines) and re.match(r"\.\.\.( |$)", lines[i]):
                source.append(lines[i][4:])
                out.append(lines[i])
                i += 1
            shown = []
            while i < len(lines) and not lines[i].startswith(">>> "):
                shown.append(lines[i])
                i += 1
            real = self.ask_python("\n".join(source)).rstrip("\n")
            good = matches("\n".join(shown), real)
            self.say(good, ">>> " + source[0], "\n".join(shown), real)
            out += shown if good else real.split("\n") if real else []
        return out

    def run(self):
        with open(self.path, encoding="utf-8") as f:
            lines = f.read().split("\n")
        out, i, skip = [], 0, False
        while i < len(lines):
            line = lines[i]
            if line.startswith("% "):
                skip = self.note(line) == "skip" or skip
                out.append(line)
                i += 1
                continue
            m = re.match(r"^(`{3,})(.*)$", line)
            if not m:
                out.append(line)
                i += 1
                continue
            end = next(n for n in range(i + 1, len(lines)) if lines[n].rstrip() == m[1])
            block, info = lines[i + 1 : end], m[2].strip()
            out.append(line)
            head = []
            while info.startswith("{") and block and (re.match(r"^:[\w-]+:", block[0]) or not block[0].strip()):
                head.append(block.pop(0))
            caption = next((h.split(":", 2)[2].strip() for h in head if h.startswith(":caption:")), "")
            out += head
            if skip:
                out += block
                skip = False
            elif self.line:
                path, number, *gone = self.line
                path, self.line = os.path.join(self.cwd, path), None
                text = open(path, encoding="utf-8").read().split("\n")
                text[int(number) - 1] = "\n".join(block)
                text = [t for n, t in enumerate(text, 1) if str(n) not in gone]
                open(path, "w", encoding="utf-8").write("\n".join(text))
                print("line  %s: %s" % (self.name, number))
                out += block
            elif info in ("console", "{code-block} console"):
                out += self.console(block)
            elif info in ("shell", "{code-block} shell") and not caption:
                self.shown_only("\n".join(block))
                out += block
            elif info.startswith("{literalinclude}"):
                source = os.path.join(os.path.dirname(self.path), info.split()[1])
                if ":language: shell" in head:
                    self.shown_only(open(source, encoding="utf-8").read().strip())
                elif caption and os.path.exists(os.path.join(self.cwd, caption)):
                    self.same(source, os.path.join(self.cwd, caption))
                elif caption:
                    shutil.copy(source, os.path.join(self.cwd, caption))
            elif info in ("pycon", "{code-block} pycon"):
                out += self.pycon(block)
            elif caption and re.match(r"([\w./-]+\.\w+|Caddyfile|.git/hooks/pre-commit)(,|$)", caption):
                self.file(caption, block)
                out += block
            elif info.startswith("{") and "code-block" not in info:
                out += block
            else:
                raise SystemExit("%s:%d: this block is neither run nor marked with %% skip: %s" % (self.name, i + 1, info))
            out.append(lines[end])
            i = end + 1
        self.stop()
        new = "\n".join(out)
        target = os.path.join(os.path.dirname(self.work.rstrip("/")), "real", self.name)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as f:
            f.write(new)
        return self.ran, self.failed


def main():
    docs, work, *names = sys.argv[1:]
    docs, work = os.path.abspath(docs), os.path.abspath(work)
    os.makedirs(work, exist_ok=True)
    ran = failed = 0
    for name in names:
        page = Page(docs, work, name)
        try:
            page.run()
        finally:
            page.stop()
        ran, failed = ran + page.ran, failed + page.failed
    print("\n%d examples run, %d differ" % (ran, failed))
    sys.exit(1 if failed else 0)


main()
