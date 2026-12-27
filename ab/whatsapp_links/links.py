"""The addresses: a chat with a number, and a place on a map. Knows nothing about QGIS."""
import re
from urllib.parse import quote

from . import phones

PIECE = re.compile(r"\[%(.*?)%\]", re.S)
MAPS = ("none", "google", "osm")


def chat(digits, message=""):
    """https://wa.me/… with the message waiting in it. Without digits WhatsApp asks whom to send it to."""
    text = message.strip()
    return "https://wa.me/" + digits + ("?text=" + quote(text, safe="") if text else "")


def number(value, country=None):
    """Digits with the country code, or phones.Wrong"""
    return phones.read(value, country)[1]


def place(latitude, longitude, service="google"):
    lat, lon = ("%.6f" % value for value in (latitude, longitude))
    if service == "osm":
        return "https://www.openstreetmap.org/?mlat=%s&mlon=%s#map=17/%s/%s" % (lat, lon, lat, lon)
    return "https://maps.google.com/?q=%s,%s" % (lat, lon)


def join(*parts):
    """The lines of a message, without the empty ones"""
    return "\n".join(part.strip() for part in parts if part and part.strip())


def as_expression(template, quoted):
    """Hello [% "name" %]! → 'Hello ' || coalesce("name", '') || '!'   (`quoted` puts a text in the quotes of an expression)"""
    parts, at = [], 0
    for piece in PIECE.finditer(template):
        if piece.start() > at:
            parts.append(quoted(template[at:piece.start()]))
        parts.append("coalesce(%s, '')" % piece[1].strip())
        at = piece.end()
    if at < len(template):
        parts.append(quoted(template[at:]))
    return " || ".join(parts)
