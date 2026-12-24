"""One spelling for an Arabic text. The PostgreSQL function in ``sql.py`` follows the same rules."""

import re
import unicodedata

# The joined shapes that come out of old programs and PDF files
SHAPES = "\\uFB50-\\uFDFF\\uFE70-\\uFEFC"

# Vowel signs, tatweel and invisible marks of direction
MARKS = (
    "\\u0610-\\u061A\\u061C\\u0640\\u064B-\\u065F\\u0670\\u06D6-\\u06DC\\u06DF-\\u06E4\\u06E7\\u06E8\\u06EA-\\u06ED"
    "\\u08CA-\\u08E1\\u08E3-\\u08FF\\u00AD\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2069\\uFEFF"
)

SPACES = "\\u0009-\\u000D\\u0020\\u0085\\u00A0\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000"

LETTERS = {
    "\u0627": "\u0622\u0623\u0625\u0671",  # alef: with madda, hamza above, hamza below, wasla
    "\u064a": "\u0649\u06cc\u06d0\u0626",  # yeh: alef maksura, Persian yeh, with two dots, with hamza
    "\u0648": "\u0624",  # waw with hamza
    "\u0643": "\u06a9",  # Persian kaf
    "\u0647": "\u0629\u06be\u06c1\u06d5",  # heh: teh marbuta, two Urdu hehs, Kurdish ae
    ".": "\u066b",
    ",": "\u066c",
}
_PAIRS = [(old, new) for new, olds in LETTERS.items() for old in olds]
_PAIRS += [(chr(zero + digit), str(digit)) for zero in (0x660, 0x6F0, 0xFF10) for digit in range(10)]
# Capitals, so that Ahmed is ahmed too
_PAIRS += [(chr(code), chr(code + 32)) for code in (*range(0x41, 0x5B), *range(0xC0, 0xDF)) if code != 0xD7]  # noqa: PLR2004
FROM, TO = ("".join(side) for side in zip(*_PAIRS, strict=True))

_shape = re.compile(f"[{SHAPES}]")
_marks = re.compile(f"[{MARKS}]+")
_spaces = re.compile(f"[{SPACES}]+")
_letters = str.maketrans(FROM, TO)


def normalize(text: str | None) -> str | None:
    """``أحْمَد  علىّ`` and ``احمد علي`` both come back as ``احمد علي``. For comparing, not for showing."""
    if text is None:
        return None
    text = _shape.sub(lambda sign: unicodedata.normalize("NFKC", sign[0]).lstrip(" "), text)
    return _spaces.sub(" ", _marks.sub("", text).translate(_letters)).strip(" ")
