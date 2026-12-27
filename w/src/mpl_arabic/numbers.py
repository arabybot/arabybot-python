"""Numbers with Arabic digits, as text and on an axis."""

import re

from matplotlib.ticker import FixedFormatter, Formatter, ScalarFormatter

from .text import ALM

_TO_ARABIC = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
# Not a number that belongs to a Latin word: iPhone 17, COVID-19, v2.5, Q1.
_NUMBER = re.compile(r"(?<![A-Za-z])(?<![A-Za-z][ .\-])(?<![\d.,])[-\u2212]?\d[\d,]*(?:\.\d+)?(?:\s?%)?")
_MATHDEFAULT = re.compile(r"\\mathdefault\{([^{}]*)\}")


def digits(text):
    """
    Write the numbers in a text with Arabic digits: ``1,250.5`` becomes ``١٬٢٥٠٫٥`` and ``20%`` becomes ``٢٠٪``.

    Minus and percent signs get the invisible mark that Unicode's locale data (CLDR) gives them, so that they stand on the right side
    of the number: the minus to its right, the percent sign to its left.

    Only digits 0 to 9 change, with the separators inside the number. Dates and times keep their punctuation, and a number that
    belongs to a Latin word stays as it is: ``iPhone 17``, ``COVID-19``, ``v2.5``.
    """
    return _NUMBER.sub(_one, text)


def _one(match):
    found = match[0]
    sign = found[0] in "-\u2212"
    # A comma at the end belongs to the sentence, not to the number.
    body = found[1:] if sign else found
    tail = ""
    while body.endswith(","):
        body, tail = body[:-1], tail + ","
    body = body.translate(_TO_ARABIC).replace(",", "٬").replace(".", "٫").replace("%", "٪" + ALM)
    before = match.string[: match.start()]
    if sign and before and not before[-1].isspace() and before[-1] not in "([":
        return found[0] + body + tail  # 2026-12 or 5-10: a hyphen, not a minus sign
    return (ALM + "-" if sign else "") + body + tail


def number(value, decimals=None, *, percent=False, arabic_digits=True):
    """
    One number as text, for ``bar_label(bars, fmt=number)`` and the like.

    ``decimals`` fixes the number of decimals; without it, up to two are shown and zeros at the end are dropped.
    ``percent`` adds a percent sign.
    """
    if decimals is None:
        text = f"{value:,.2f}".rstrip("0").rstrip(".")
        text = "0" if text == "-0" else text
    else:
        text = f"{value:,.{decimals}f}"
    text += "%" if percent else ""
    return digits(text) if arabic_digits else text


class ArabicFormatter(Formatter):
    """
    Any Matplotlib formatter, with its numbers written in Arabic digits.

    >>> ax.yaxis.set_major_formatter(ArabicFormatter())
    >>> ax.yaxis.set_major_formatter(ArabicFormatter(PercentFormatter(1)))
    """

    def __init__(self, base=None):
        self.base = ScalarFormatter(useMathText=False) if base is None else base

    def set_axis(self, axis):
        super().set_axis(axis)
        self.base.set_axis(axis)

    def set_locs(self, locs):
        self.locs = locs
        self.base.set_locs(locs)

    def __call__(self, x, pos=None):
        return self._convert(self.base(x, pos))

    def format_ticks(self, values):
        return [self._convert(label) for label in self.base.format_ticks(values)]

    def format_data(self, value):
        return self._convert(self.base.format_data(value))

    def format_data_short(self, value):
        return self._convert(self.base.format_data_short(value))

    def get_offset(self):
        return self._convert(self.base.get_offset())

    def _convert(self, label):
        label = _MATHDEFAULT.sub(r"\1", label)
        if label.count("$") == 2 and label[0] == label[-1] == "$" and not re.search(r"[\\^_{]", label):
            label = label[1:-1]  # nothing mathematical was in there but the number
        return label if "$" in label else digits(label)


def wrap(formatter):
    """The same formatter with Arabic digits, or as it is if it already has them."""
    if isinstance(formatter, FixedFormatter):
        return FixedFormatter([digits(str(label)) for label in formatter.seq])
    return formatter if isinstance(formatter, ArabicFormatter) else ArabicFormatter(formatter)
