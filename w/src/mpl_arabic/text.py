"""Month and weekday names, and the mark that tells a line where to start."""

import re

RLM = "\u200f"  # right-to-left mark: no width, no shape, only a direction
ALM = "\u061c"  # Arabic letter mark: the same, and digits after it count as Arabic

_ARABIC = re.compile("[\u0620-\u064a\u066e-\u06d3\u06fa-\u06ff\u0750-\u077f\u08a0-\u08c9]")
_STRONG = re.compile(r"[^\W\d_]")
_MATH = re.compile(r"(?<!\\)\$.*?(?<!\\)\$", re.DOTALL)

_GREGORIAN = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
]  # fmt: skip
_LEVANT = [
    "كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران",
    "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول",
]  # fmt: skip
_MAGHREB = [
    "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
    "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
]  # fmt: skip
_MOROCCO = [
    "يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو",
    "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر",
]  # fmt: skip
_MAURITANIA = [
    "يناير", "فبراير", "مارس", "إبريل", "مايو", "يونيو",
    "يوليو", "أغشت", "شتمبر", "أكتوبر", "نوفمبر", "دجمبر",
]  # fmt: skip

#: The month names people use, by ISO country code. Any other code gets the names of Egypt and the Gulf.
MONTHS = {
    "EG": _GREGORIAN,
    **dict.fromkeys(("IQ", "JO", "LB", "PS", "SY"), _LEVANT),
    **dict.fromkeys(("DZ", "TN"), _MAGHREB),
    "MA": _MOROCCO,
    "MR": _MAURITANIA,
}

#: The days of the week, Sunday first.
WEEKDAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]

HIJRI_MONTHS = [
    "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
    "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
]  # fmt: skip


def months(country):
    """The twelve month names of a country, from its two-letter code."""
    return MONTHS.get(str(country).upper(), _GREGORIAN)


def has_arabic(text):
    """Whether the text has at least one Arabic letter."""
    return bool(_ARABIC.search(text))


def mark(text):
    """
    Make each line with Arabic in it start from the right.

    A line takes its direction from its first letter, so "iPhone 17 متوفر" is laid out from left to right although it is
    an Arabic sentence. This puts an invisible right-to-left mark in front of such lines and leaves all others alone.
    Lines with math are left alone too: Matplotlib draws those with another engine.
    """
    return "\n".join(_mark_line(line) for line in text.split("\n"))


def _mark_line(line):
    if not has_arabic(line) or line.startswith((RLM, ALM)) or _MATH.search(line):
        return line
    first = _STRONG.search(line)
    return line if first and _ARABIC.match(first[0]) else RLM + line
