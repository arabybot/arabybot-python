"""Dates on an axis: Arabic month names, and the Hijri calendar."""

import datetime
import re

import matplotlib.dates as mdates
from matplotlib.ticker import Formatter, Locator

from .numbers import digits as arabic_digits
from .text import HIJRI_MONTHS, WEEKDAYS, months

# strftime writes month names in the language of the system. These marks survive it and are replaced afterwards.
_MONTH, _DAY, _HALF = "\ue000", "\ue001", "\ue002"
_CODES = {"%B": _MONTH + "%m", "%b": _MONTH + "%m", "%h": _MONTH + "%m", "%A": _DAY + "%w", "%a": _DAY + "%w", "%p": _HALF + "%H"}
_CODE = re.compile("%[-#]?[a-zA-Z%]")
_MARKED = re.compile(f"([{_MONTH}{_DAY}{_HALF}])(\\d+)")


def _prepare(fmt):
    return _CODE.sub(lambda found: _CODES.get(found[0], found[0]), fmt)


class _Names:
    """Puts the names in, and Arabic digits if they are wanted."""

    def _set_names(self, country, digits):
        self._months = months(country)
        self._digits = digits

    def _finish(self, label):
        label = _MARKED.sub(self._name, label)
        return arabic_digits(label) if self._digits else label

    def _name(self, found):
        kind, value = found[1], int(found[2])
        if kind == _MONTH:
            return self._months[value - 1]
        if kind == _DAY:
            return WEEKDAYS[value]
        return "ص" if value < 12 else "م"


class ArabicDateFormatter(_Names, mdates.DateFormatter):
    """
    ``matplotlib.dates.DateFormatter`` with Arabic names for months, days and morning or evening.

    Parameters
    ----------
    fmt : str
        A ``strftime`` format, such as ``"%d %B %Y"``.
    country : str
        Two-letter country code. The seventh month is يوليو in Egypt, تموز in Iraq, جويلية in Tunisia and يوليوز in Morocco.
    digits : bool
        Write numbers with Arabic digits.
    """

    def __init__(self, fmt="%d %B %Y", country="EG", *, digits=False, tz=None, usetex=None):
        mdates.DateFormatter.__init__(self, _prepare(fmt), tz=tz, usetex=usetex)
        self._set_names(country, digits)

    def __call__(self, x, pos=0):
        return self._finish(super().__call__(x, pos))


class ArabicConciseDateFormatter(_Names, mdates.ConciseDateFormatter):
    """
    ``matplotlib.dates.ConciseDateFormatter`` with Arabic month names: each label says only what changed.

    Takes the same ``country`` and ``digits`` as `ArabicDateFormatter`. Everything else goes to Matplotlib's class.
    """

    def __init__(self, locator, country="EG", *, digits=False, formats=None, zero_formats=None, offset_formats=None, **kwargs):
        super().__init__(locator, formats=formats, zero_formats=zero_formats, offset_formats=offset_formats or
                         ["", "%Y", "%B %Y", "%d %B %Y", "%d %B %Y", "%d %B %Y %H:%M"], **kwargs)  # fmt: skip
        self._set_names(country, digits)
        self.formats = [_prepare(fmt) for fmt in self.formats]
        self.zero_formats = [_prepare(fmt) for fmt in self.zero_formats]
        self.offset_formats = [_prepare(fmt) for fmt in self.offset_formats]

    def format_ticks(self, values):
        return [self._finish(label) for label in super().format_ticks(values)]

    def get_offset(self):
        return self._finish(super().get_offset())


def _hijri():
    try:
        import hijridate
    except ImportError as error:
        raise ImportError("Hijri dates need the package hijridate: pip install mpl-arabic[hijri]") from error
    return hijridate


class HijriDateFormatter(Formatter):
    """
    Dates of the Umm al-Qura calendar on a normal date axis, for years 1343 to 1500 (1924 to 2077).

    ``fmt`` knows ``%d`` or ``%-d`` for the day, ``%m`` or ``%-m`` for the month's number, ``%B`` for its name and ``%Y``.
    """

    def __init__(self, fmt="%-d %B %Y", *, digits=False, tz=None):
        self.fmt, self.digits, self.tz = fmt, digits, tz
        self._calendar = _hijri()

    def __call__(self, x, pos=None):
        date = mdates.num2date(x, self.tz)
        try:
            hijri = self._calendar.Gregorian(date.year, date.month, date.day).to_hijri()
        except (OverflowError, ValueError):
            return ""  # outside the years the calendar is published for
        values = {
            "%d": f"{hijri.day:02}", "%-d": str(hijri.day), "%#d": str(hijri.day), "%m": f"{hijri.month:02}",
            "%-m": str(hijri.month), "%#m": str(hijri.month), "%B": HIJRI_MONTHS[hijri.month - 1],
            "%b": HIJRI_MONTHS[hijri.month - 1], "%Y": str(hijri.year), "%%": "%",
        }  # fmt: skip
        text = _CODE.sub(lambda found: values.get(found[0], found[0]), self.fmt)
        return arabic_digits(text) if self.digits else text


class HijriLocator(Locator):
    """
    A tick on the first day of Hijri months.

    ``bymonth`` picks the months, 1 for محرم to 12 for ذو الحجة: ``HijriLocator(bymonth=9)`` marks the first day of each Ramadan.
    ``interval`` takes every second or third of them, and so on. Without it, there are as many ticks as fit, up to ``maxticks``.
    """

    MAX = 400
    STEPS = (1, 2, 3, 6, 12, 24, 60, 120, 240, 600)

    def __init__(self, bymonth=None, interval=None, *, maxticks=8, tz=None):
        chosen = range(1, 13) if bymonth is None else [bymonth] if isinstance(bymonth, int) else bymonth
        self.bymonth, self.interval, self.maxticks, self.tz = sorted(set(chosen)), interval, maxticks, tz
        if not self.bymonth or self.bymonth[0] < 1 or self.bymonth[-1] > 12:
            raise ValueError("bymonth takes numbers from 1 to 12")
        self._calendar = _hijri()

    def __call__(self):
        return self.tick_values(*sorted(self.axis.get_view_interval()))

    def tick_values(self, vmin, vmax):
        first, last = (mdates.num2date(value, self.tz) for value in (vmin, vmax))
        start = max(first.date(), datetime.date(1924, 8, 1))
        end = min(last.date(), datetime.date(2077, 11, 16))
        if start > end:
            return []
        hijri = self._calendar.Gregorian(start.year, start.month, start.day).to_hijri()
        year, month, ticks = hijri.year, hijri.month, []
        while year <= 1500:
            if month in self.bymonth:
                day = datetime.date(*self._calendar.Hijri(year, month, 1).to_gregorian().datetuple())
                if day > end:
                    break
                # Counted from the calendar, so that ticks stay where they are when the reader pans.
                place = year * len(self.bymonth) + self.bymonth.index(month)
                tick = mdates.date2num(datetime.datetime.combine(day, datetime.time(), first.tzinfo))
                if vmin <= tick <= vmax:
                    ticks.append((place, tick))
            year, month = (year + 1, 1) if month == 12 else (year, month + 1)
        return self._thin(ticks)

    def _thin(self, ticks):
        if self.interval is not None:
            chosen = [tick for place, tick in ticks if place % self.interval == 0]
            if len(chosen) > self.MAX:
                raise RuntimeError(f"HijriLocator would draw {len(chosen)} ticks: give it a larger interval")
            return chosen
        for step in self.STEPS:
            chosen = [tick for place, tick in ticks if place % step == 0]
            if len(chosen) <= self.maxticks:
                break
        return chosen
