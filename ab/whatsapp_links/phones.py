"""Reads a phone number the way people write it, and gives it the way WhatsApp needs it.

The rules of each country are in regions.json, taken from Google's libphonenumber (Apache License 2.0).
"""
import json
import os
import re

with open(os.path.join(os.path.dirname(__file__), "regions.json"), encoding="utf-8") as source:
    REGIONS = json.load(source)

# Marks nobody sees, which come along when a number is copied from a page or a chat
INVISIBLE = re.compile("[\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]")
LINK = re.compile(r"(?:wa\.me/|[?&]phone=)\+?(\d{7,15})\b", re.I)
ALLOWED = re.compile(r"[\d\s()+./\\,;|\u2010-\u2015\u2212-]*")
BETWEEN = re.compile(r"[/\\,;|\n]| - ")

BY_CODE = {}
for _id, _region in REGIONS.items():
    BY_CODE.setdefault(_region["code"], []).insert(0 if _region.get("main") else len(BY_CODE.get(_region["code"], [])), _id)
NAMES = {name.casefold(): region for region, rules in REGIONS.items() for name in rules["names"]}
NAMES.update({"uae": "AE", "الإمارات": "AE", "السعودية": "SA", "ksa": "SA", "فلسطين": "PS", "palestine": "PS", "uk": "GB", "usa": "US"})


class Wrong(ValueError):
    """The number cannot be used. `reason` is a key of words.py."""

    def __init__(self, reason):
        super().__init__(reason)
        self.reason = reason


def region_of(country):
    """EG, 20, +20, Egypt or مصر -> EG"""
    if isinstance(country, float):
        country = "%d" % country
    text = ascii_digits(INVISIBLE.sub("", str(country))).strip()
    if text.upper() in REGIONS:
        return text.upper()
    if text.casefold() in NAMES:
        return NAMES[text.casefold()]
    code = re.sub(r"^(\+|00)", "", text)
    if code in BY_CODE:
        return BY_CODE[code][0]
    raise Wrong("country_unknown")


def ascii_digits(text):
    """Arabic, Persian and other digits as 0-9"""
    return "".join(str(int(sign)) if sign.isdecimal() else sign for sign in text)


def fits(pattern, digits):
    return bool(pattern) and re.fullmatch(pattern, digits, re.A) is not None


def without_trunk(region, digits):
    """0100 123 4567 -> 100 123 4567: what is dialled only inside the country goes"""
    rules = REGIONS[region]
    found = re.match(rules["trunk"], digits, re.A) if rules.get("trunk") else None
    if not found or not found.end():
        return digits
    last = found.lastindex and found.group(len(found.groups()))
    if rules.get("rule") and last:
        short = re.sub(r"\$(\d)", lambda group: found.group(int(group[1])) or "", rules["rule"]) + digits[found.end():]
    else:
        short = digits[found.end():]
    if fits(rules["any"], digits) and not fits(rules["any"], short):
        return digits
    return short


def abroad(digits):
    """The number after + or 00: finds its country and gives (region, national number)"""
    for size in (1, 2, 3):
        regions = BY_CODE.get(digits[:size])
        if not regions:
            continue
        rest = digits[size:]
        for kind in ("mobile", "other"):
            for region in regions:
                national = without_trunk(region, rest)
                lead = REGIONS[region].get("lead")
                if fits(REGIONS[region][kind], national) and not (kind == "other" and lead and not re.match(lead, national)):
                    return region, national
        raise Wrong("not_a_number")
    raise Wrong("code_unknown")


def at_home(region, digits):
    """The number as it is written inside its own country"""
    rules = REGIONS[region]
    tries = [without_trunk(region, digits)]
    if digits.startswith(rules["code"]):
        tries.append(without_trunk(region, digits[len(rules["code"]):]))
    for kind in ("mobile", "other"):
        for national in tries:
            if fits(rules[kind], national):
                return region, national
    raise Wrong("not_in_country")


def read(value, country=None):
    """Gives (region, digits with the country code). Raises Wrong."""
    if isinstance(value, float):
        # A sheet that took the number for an amount has already lost its first 0
        if value != int(value) or value < 0:
            raise Wrong("not_a_number")
        value = "%d" % value
    text = ascii_digits(INVISIBLE.sub("", str(value))).strip()
    if not text:
        raise Wrong("empty")
    link = LINK.search(text)
    if link:
        text = "+" + link[1]
    text = re.sub(r"^(?:tel|whatsapp|sms):\s*", "", text, flags=re.I)
    if not ALLOWED.fullmatch(text):
        raise Wrong("letters")
    if sum(len(re.sub(r"\D", "", part)) > 6 for part in BETWEEN.split(text)) > 1:
        raise Wrong("several")
    digits = re.sub(r"\D", "", text)
    if len(digits) < 4:
        raise Wrong("short")
    if len(digits) > 18:
        raise Wrong("long")

    region = region_of(country) if country not in (None, "") else None
    if text.lstrip("( ").startswith("+"):
        region, national = abroad(digits)
    elif region is None:
        if not digits.startswith("00"):
            raise Wrong("country_missing")
        region, national = abroad(digits[2:])
    else:
        out = re.match(REGIONS[region].get("out") or "00", digits, re.A)
        try:
            region, national = at_home(region, digits)
        except Wrong:
            if not out:
                raise
            region, national = abroad(digits[out.end():])
    return region, REGIONS[region]["code"] + national
