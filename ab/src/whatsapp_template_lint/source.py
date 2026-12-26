"""JSON that remembers where each value stands, so a finding can name the line."""

import json
import re
from json.decoder import scanstring

SPACE = re.compile(r"[ \t\n\r]*")
PLAIN = re.compile(r"-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null")


class Text(str):
    at = 0


class Object(dict):
    at = 0


class Array(list):
    at = 0


def load(text):
    """The value of a JSON text. Raises json.JSONDecodeError for a text that is not JSON."""
    json.loads(text)
    return _value(text, SPACE.match(text, 0).end())[0]


def _value(s, i):
    at = i
    if s[i] == '"':
        value, i = scanstring(s, i + 1, True)
        value = Text(value)
    elif s[i] == "{":
        value, i = Object(), SPACE.match(s, i + 1).end()
        while s[i] != "}":
            key, i = scanstring(s, i + 1, True)
            i = SPACE.match(s, SPACE.match(s, i).end() + 1).end()
            value[key], i = _value(s, i)
            i = SPACE.match(s, i).end()
            if s[i] == ",":
                i = SPACE.match(s, i + 1).end()
        i += 1
    elif s[i] == "[":
        value, i = Array(), SPACE.match(s, i + 1).end()
        while s[i] != "]":
            v, i = _value(s, i)
            value.append(v)
            i = SPACE.match(s, i).end()
            if s[i] == ",":
                i = SPACE.match(s, i + 1).end()
        i += 1
    else:
        m = PLAIN.match(s, i)
        return json.loads(m.group(0)), m.end()
    value.at = at
    return value, i


def place(text, value, fallback):
    """(line, column) of a value, both from 1"""
    at = getattr(value, "at", None)
    at = getattr(fallback, "at", 0) if at is None else at
    line = text.count("\n", 0, at) + 1
    return line, at - (text.rfind("\n", 0, at) + 1) + 1
