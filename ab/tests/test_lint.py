import contextlib
import copy
import io
import json
import os
import unittest

import whatsapp_template_lint as w
from whatsapp_template_lint.rules import RULES, VARIABLE
from whatsapp_template_lint.source import load

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "files")


def run(*args):
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            code = w.main(list(args))
        except SystemExit as e:
            code = e.code
    return code, out.getvalue(), err.getvalue()


def file(name):
    return os.path.join(HERE, name)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def template(body="Hello {{1}}, your table is ready now.", samples=("Sara",), **more):
    c = {"type": "BODY", "text": body}
    if samples:
        c["example"] = {"body_text": [list(samples)]}
    t = {"name": "table_ready", "language": "en_US", "category": "UTILITY", "components": [c]}
    t.update(more)
    return t


def rules(t):
    return [f["rule"] for f in w.lint(json.dumps(t, ensure_ascii=False))[0]]


def with_buttons(*buttons):
    t = template()
    t["components"].append({"type": "BUTTONS", "buttons": list(buttons)})
    return t


URL = {"type": "URL", "text": "Open", "url": "https://example.com/"}
CALL = {"type": "PHONE_NUMBER", "text": "Call", "phone_number": "+15550000000"}
YES, NO = {"type": "QUICK_REPLY", "text": "Yes"}, {"type": "QUICK_REPLY", "text": "No"}
CODE = {"type": "COPY_CODE", "example": "SUMMER25"}


class Files(unittest.TestCase):
    def test_a_good_template_has_no_findings(self):
        code, out, _ = run(file("good.json"))
        self.assertEqual((code, out.strip()), (0, "1 template in 1 file: 0 errors, 0 warnings"))

    def test_every_finding_of_a_bad_file_stands_on_its_line(self):
        code, out, _ = run("--format", "json", file("bad.json"))
        self.assertEqual(code, 1)
        found = [(f["line"], f["rule"]) for f in json.loads(out)]
        lines = read(file("bad.json")).split("\n")
        at = lambda piece: next(i for i, x in enumerate(lines, 1) if piece in x)
        for piece, rule in [
            ("Summer-Sale", "name"), ("en-US", "language"), ("PROMOTION", "category"),
            ("*Sale*", "header-variables"), ("*Sale*", "header-markdown"), ("*Sale*", "sample"),
            ("bit.ly", "variable-mix"), ("bit.ly", "variable-edge"), ("bit.ly", "sample"), ("bit.ly", "short-link"),
            ("Reply STOP", "footer-variables"), ("Open the shop", "button-label"), ("Open the shop", "button-url"),
            ('"yes"', "button-twice"), ('"FOOTER", "text": ""', "footer-length"),
        ]:
            self.assertIn((at(piece), rule), found, (piece, rule))
        self.assertIn("button-order", [r for _, r in found])
        self.assertIn("body-missing", [r for _, r in found])

    def test_a_message_that_uses_a_template_is_not_a_template(self):
        self.assertEqual(run(file("message.json"))[1].strip(), "0 templates in 1 file: 0 errors, 0 warnings")

    def test_broken_json_names_the_place(self):
        code, out, _ = run(file("broken.json"))
        self.assertEqual(code, 1)
        self.assertIn("broken.json:3:18: error: Expecting value [json]", out)

    def test_a_folder_skips_files_that_have_no_template(self):
        code, out, _ = run(HERE)
        self.assertEqual(code, 1)
        self.assertNotIn("broken.json", out)
        self.assertNotIn("message.json", out)
        self.assertIn("3 templates in 2 files", out)

    def test_a_missing_file_is_code_2(self):
        code, _, err = run(file("nothing.json"))
        self.assertEqual(code, 2)
        self.assertIn("nothing.json", err)

    def test_disable_and_strict(self):
        off = ",".join(r for r in RULES if RULES[r][0] == "error")
        self.assertEqual(run("--disable", off, file("bad.json"))[0], 0)
        self.assertEqual(run("--disable", off, "--strict", file("bad.json"))[0], 1)
        self.assertEqual(run("--disable", "no-such-rule", file("bad.json"))[0], 2)

    def test_sarif(self):
        log = json.loads(run("--format", "sarif", file("bad.json"))[1])
        one = log["runs"][0]
        self.assertEqual(log["version"], "2.1.0")
        self.assertEqual({r["ruleId"] for r in one["results"]}, {r["id"] for r in one["tool"]["driver"]["rules"]})
        self.assertTrue(all(r["locations"][0]["physicalLocation"]["region"]["startLine"] > 0 for r in one["results"]))

    def test_the_list_of_rules(self):
        code, out, _ = run("--rules")
        self.assertEqual((code, len(out.strip().split("\n"))), (0, len(RULES)))


class Reader(unittest.TestCase):
    def test_reads_what_json_reads(self):
        for text in ['{"a":[1,-2.5e3,true,false,null,"\\u0627\\n\\"x"],"b":{},"c":[],"d":{"e":[{}]}}', ' [ ] ', '"x"', "3", '{"a" : 1 , "b" : [ 1 , 2 ] }']:
            self.assertEqual(load(text), json.loads(text))

    def test_the_last_of_two_equal_keys_wins(self):
        self.assertEqual(load('{"a":1,"a":"b"}'), {"a": "b"})


class Rules(unittest.TestCase):
    def ok(self, t):
        self.assertEqual(rules(t), [])

    def has(self, rule, t):
        self.assertIn(rule, rules(t))

    def test_body(self):
        self.ok(template())
        self.ok(template("Your table is ready.", ()))
        self.ok(template("x" * 1024, ()))
        self.has("body-length", template("x" * 1025, ()))
        self.has("body-missing", template("  ", ()))
        self.has("variable-edge", template("{{1}} your table is ready now"))
        self.has("variable-edge", template("Your table is ready now {{1}}"))
        self.has("variable-edge", template("Your table is ready now {{1}}."))
        self.has("variable-density", template("Hi {{1}} {{2}} {{3}} bye", ("a", "b", "c")))

    def test_an_emoji_may_count_for_two(self):
        found = w.lint(json.dumps(template("x" * 1023 + "\U0001f600", ())))[0]
        self.assertEqual([f["rule"] for f in found], ["body-length"])
        self.assertIn("if an emoji counts for two", found[0]["message"])

    def test_variables(self):
        self.has("variable-order", template("Hi {{2}} and {{1}} there", ("a", "b")))
        self.has("variable-order", template("Hi {{1}} and {{3}} there", ("a", "b")))
        self.ok(template("Hi {{1}}, yes {{1}}, your table {{2}} is ready", ("a", "b")))
        self.has("variable-name", template("Hello dear {{First Name}} there", ()))
        self.has("braces", template("Hello dear {1}} there", ()))
        self.has("braces", template("Hello dear {{1} there", ()))
        self.has("variable-format", template("Hello dear {{first_name}} there", ()))

    def test_samples(self):
        self.has("sample", template(samples=()))
        self.has("sample", template("Dear {{1}} and {{2}} there", ("a",)))
        self.has("sample", template("Dear {{1}} and {{2}} there", ("a", " ")))
        named = template("Dear {{first_name}} at our table", (), parameter_format="named")
        self.has("sample", named)
        named["components"][0]["example"] = {"body_text_named_params": [{"param_name": "first_name", "example": "Sara"}]}
        self.ok(named)

    def test_header_and_footer(self):
        def head(**c):
            t = template()
            t["components"].insert(0, dict({"type": "HEADER"}, **c))
            return t
        self.ok(head(format="TEXT", text="x" * 60))
        self.has("header-length", head(format="TEXT", text="x" * 61))
        self.has("header-length", head(format="TEXT", text=""))
        self.has("header-format", head(format="AUDIO"))
        self.ok(head(format="IMAGE", example={"header_handle": ["4::aW"]}))
        self.ok(head(format="TEXT", text="For {{1}}", example={"header_text": ["Sara"]}))
        self.ok(head(format="TEXT", text="snake_case stays"))
        t = template()
        t["components"].append({"type": "FOOTER", "text": "x" * 61})
        self.has("footer-length", t)
        t["components"].append({"type": "FOOTER", "text": "x"})
        self.has("component-twice", t)

    def test_buttons(self):
        self.ok(with_buttons(URL, CALL))
        self.ok(with_buttons(YES, NO))
        self.assertEqual(rules(with_buttons(YES, NO, URL)), ["desktop"])
        self.has("button-order", with_buttons(YES, URL, NO))
        self.has("button-count", with_buttons(URL, dict(URL, text="b"), dict(URL, text="c")))
        self.has("button-count", with_buttons(CALL, dict(CALL, text="b")))
        self.has("button-count", with_buttons(*[{"type": "QUICK_REPLY", "text": str(i)} for i in range(11)]))
        self.assertEqual(rules(with_buttons(*[{"type": "QUICK_REPLY", "text": str(i)} for i in range(10)])), ["desktop"])
        self.has("button-label", with_buttons({"type": "QUICK_REPLY", "text": "x" * 41}))
        self.assertEqual(rules(with_buttons({"type": "QUICK_REPLY", "text": "x" * 26})), ["button-label-long"])
        self.has("button-url", with_buttons(dict(URL, url="example.com")))
        self.has("sample", with_buttons(dict(URL, url="https://example.com/{{1}}")))
        self.ok(with_buttons(dict(URL, url="https://example.com/{{1}}", example=["a"])))
        self.ok(with_buttons(CODE))
        self.has("button-code", with_buttons(dict(CODE, example="x" * 21)))
        self.has("button-label", with_buttons(dict(CALL, phone_number="call us")))

    def test_authentication(self):
        self.ok({"name": "code", "language": "ar", "category": "AUTHENTICATION", "components": [
            {"type": "BODY", "add_security_recommendation": True}, {"type": "FOOTER", "code_expiration_minutes": 5},
            {"type": "BUTTONS", "buttons": [{"type": "OTP", "otp_type": "COPY_CODE", "text": "نسخ الكود"}]}]})

    def test_the_script_of_the_language(self):
        self.has("script", template(language="ar"))
        self.ok(template("أهلًا {{1}}، ترابيزتك جاهزة دلوقتي.", language="ar"))
        self.ok(template("تم شحن iPhone 17 Pro ليك يا {{1}} النهارده.", language="ar"))
        self.ok(template(language="sv"))

    def test_two_templates_of_one_name(self):
        self.has("template-twice", [template(), template()])
        self.ok([template(), template("أهلًا {{1}}، ترابيزتك جاهزة دلوقتي.", language="ar")])

    def test_odd_values_do_not_break_it(self):
        base = json.loads(read(file("good.json")))

        def paths(v, at=()):
            yield at
            for k, x in (v.items() if isinstance(v, dict) else enumerate(v) if isinstance(v, list) else ()):
                yield from paths(x, at + (k,))
        for path in list(paths(base))[1:]:
            for odd in (None, 7, True, "", "{{", [], {}, [[]], [None], {"a": None}):
                t = copy.deepcopy(base)
                spot = t
                for k in path[:-1]:
                    spot = spot[k]
                spot[path[-1]] = odd
                w.lint(json.dumps(t))

    def test_every_rule_is_used(self):
        text = read(os.path.join(os.path.dirname(w.__file__), "rules.py"))
        for r in RULES:
            self.assertTrue(r in ("json", "template-twice") or 'yield "%s"' % r in text, r)

    def test_no_slow_pattern(self):
        VARIABLE.findall("{{" * 5000)
        w.lint(json.dumps(template("{{ " * 300 + "a", ())))


if __name__ == "__main__":
    unittest.main()
