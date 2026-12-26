"""Checks WhatsApp message template files against Meta's published rules, offline."""

import argparse
import json
import os
import sys

from .rules import RULES, check, templates
from .source import load, place

__version__ = "1.0.0"
HOME = "https://github.com/arabybot/whatsapp-template-lint"


def lint(text, path="-", seen=None):
    """The findings of one file's text: [{path, line, column, level, rule, template, message}], and how many templates it has."""
    seen = {} if seen is None else seen
    try:
        value = load(text)
    except json.JSONDecodeError as e:
        return [dict(path=path, line=e.lineno, column=e.colno, level="error", rule="json", template="", message=e.msg)], 0
    out, count = [], 0
    for t in templates(value):
        count += 1
        name = t.get("name") if isinstance(t.get("name"), str) else ""
        label = " ".join(x for x in (name, t.get("language") if isinstance(t.get("language"), str) else "") if x)
        for rule, message, where in check(t):
            line, column = place(text, where, t)
            out.append(dict(path=path, line=line, column=column, level=RULES[rule][0], rule=rule, template=label, message=message))
        if name and isinstance(t.get("language"), str):
            first = seen.setdefault((name, str(t["language"])), None)
            line, column = place(text, t["name"], t)
            if first:
                out.append(dict(path=path, line=line, column=column, level=RULES["template-twice"][0], rule="template-twice", template=label, message="the same name and language as %s" % first))
            else:
                seen[(name, str(t["language"]))] = "%s:%d" % (path, line)
    return sorted(out, key=lambda f: (f["line"], f["column"])), count


def files(paths):
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, names in os.walk(p):
                dirs[:] = sorted(d for d in dirs if not d.startswith(".") and d not in ("node_modules", "vendor"))
                for n in sorted(names):
                    if n.endswith(".json"):
                        yield os.path.join(root, n), False
        else:
            yield p, True


def sarif(found):
    used = sorted({f["rule"] for f in found})
    return {
        "$schema": "https://json.schemastore.org/sarif-2.1.0.json", "version": "2.1.0",
        "runs": [{
            "tool": {"driver": {"name": "whatsapp-template-lint", "version": __version__, "informationUri": HOME, "rules": [
                {"id": r, "shortDescription": {"text": RULES[r][1]}, "helpUri": HOME + "#rules", "defaultConfiguration": {"level": RULES[r][0]}} for r in used]}},
            "results": [{
                "ruleId": f["rule"], "level": f["level"], "message": {"text": (f["template"] + ": " if f["template"] else "") + f["message"]},
                "locations": [{"physicalLocation": {"artifactLocation": {"uri": f["path"].replace(os.sep, "/")}, "region": {"startLine": f["line"], "startColumn": f["column"]}}}]} for f in found],
        }],
    }


def main(argv=None):
    p = argparse.ArgumentParser(prog="whatsapp-template-lint", description="Checks WhatsApp message template files (JSON) against Meta's published rules, offline.")
    p.add_argument("paths", nargs="*", help="files, or folders to look through for .json files; - reads from the standard input")
    p.add_argument("--format", choices=("text", "json", "sarif"), default="text", help="how to write the findings (text)")
    p.add_argument("--disable", metavar="RULE[,RULE]", action="append", default=[], help="rules to leave out")
    p.add_argument("--strict", action="store_true", help="a warning fails the run too")
    p.add_argument("--rules", action="store_true", help="list the rules and stop")
    p.add_argument("--version", action="version", version="whatsapp-template-lint " + __version__)
    a = p.parse_args(argv)
    if a.rules:
        for name, (level, text) in RULES.items():
            print("%-20s %-8s %s" % (name, level, text))
        return 0
    if not a.paths:
        p.error("name a file or a folder")
    off = {r.strip() for d in a.disable for r in d.split(",") if r.strip()}
    unknown = off - set(RULES)
    if unknown:
        p.error("no such rule: " + ", ".join(sorted(unknown)))
    found, count, read, seen = [], 0, 0, {}
    for path, asked in files(a.paths):
        try:
            if path == "-":
                text = sys.stdin.read()
            else:
                with open(path, encoding="utf-8-sig") as f:
                    text = f.read()
        except (OSError, UnicodeDecodeError) as e:
            if asked:
                print("whatsapp-template-lint: %s: %s" % (path, e), file=sys.stderr)
                return 2
            continue
        got, n = lint(text, path, seen)
        if not asked and n == 0:
            continue  # a .json file of something else, met on the way through a folder
        read, count = read + 1, count + n
        found += [f for f in got if f["rule"] not in off]
    errors = sum(1 for f in found if f["level"] == "error")
    warnings = len(found) - errors
    if a.format == "json":
        print(json.dumps(found, ensure_ascii=False, indent=2))
    elif a.format == "sarif":
        print(json.dumps(sarif(found), ensure_ascii=False, indent=2))
    else:
        for f in found:
            print("%s:%d:%d: %s: %s%s [%s]" % (f["path"], f["line"], f["column"], f["level"], f["template"] + ": " if f["template"] else "", f["message"], f["rule"]))
        s = lambda n, w: "%d %s%s" % (n, w, "" if n == 1 else "s")
        print("%s in %s: %s, %s" % (s(count, "template"), s(read, "file"), s(errors, "error"), s(warnings, "warning")))
    return 1 if errors or (a.strict and warnings) else 0
