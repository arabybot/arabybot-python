import datetime

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import pytest

from mpl_arabic import ArabicConciseDateFormatter, ArabicDateFormatter, HijriDateFormatter, HijriLocator

DAY = mdates.date2num(datetime.datetime(2026, 7, 5, 15, 30))


@pytest.mark.parametrize(
    ("country", "month"), [("EG", "يوليو"), ("SA", "يوليو"), ("iq", "تموز"), ("TN", "جويلية"), ("MA", "يوليوز")]
)
def test_month_names_by_country(country, month):
    assert ArabicDateFormatter("%d %B %Y", country)(DAY) == f"05 {month} 2026"
    assert ArabicDateFormatter("%b", country)(DAY) == month


def test_other_codes():
    assert ArabicDateFormatter("%A %H:%M %p")(DAY) == "الأحد 15:30 م"
    assert ArabicDateFormatter("%d %B", digits=True)(DAY) == "٠٥ يوليو"
    assert ArabicDateFormatter("100%% %Y")(DAY) == "100% 2026"


def dated_axis(first, last):
    _, ax = plt.subplots()
    ax.plot([first, last], [0, 1])
    ax.margins(x=0)
    return ax


def shown(ax):
    ax.figure.canvas.draw()
    return [label.get_text() for label in ax.get_xticklabels()], ax.xaxis.get_offset_text().get_text()


def test_concise():
    ax = dated_axis(datetime.date(2026, 2, 1), datetime.date(2026, 8, 1))
    ax.xaxis.set_major_formatter(ArabicConciseDateFormatter(ax.xaxis.get_major_locator()))
    names, offset = shown(ax)
    assert "مايو" in names
    assert offset == "2026"
    ax.xaxis.set_major_formatter(ArabicConciseDateFormatter(ax.xaxis.get_major_locator(), "SY", digits=True))
    names, offset = shown(ax)
    assert "أيار" in names
    assert offset == "٢٠٢٦"


def test_hijri_formatter():
    ramadan = mdates.date2num(datetime.date(2026, 2, 18))
    assert HijriDateFormatter()(ramadan) == "1 رمضان 1447"
    assert HijriDateFormatter("%d/%m/%Y", digits=True)(ramadan) == "٠١/٠٩/١٤٤٧"
    assert HijriDateFormatter()(mdates.date2num(datetime.date(1900, 1, 1))) == ""


def test_hijri_locator():
    ax = dated_axis(datetime.date(2025, 1, 1), datetime.date(2027, 12, 31))
    ax.xaxis.set_major_locator(HijriLocator(bymonth=9))
    ax.xaxis.set_major_formatter(HijriDateFormatter("%-d %B %Y"))
    assert shown(ax)[0] == ["1 رمضان 1446", "1 رمضان 1447", "1 رمضان 1448"]


def test_hijri_locator_thins_out():
    for years in (1, 5, 30, 150):
        ax = dated_axis(datetime.date(1925, 1, 1), datetime.date(1925 + years, 1, 1))
        ax.xaxis.set_major_locator(HijriLocator())
        assert 1 <= len(ax.get_xticks()) <= 8
    ax = dated_axis(datetime.date(1925, 1, 1), datetime.date(2075, 1, 1))
    ax.xaxis.set_major_locator(HijriLocator(interval=1))
    with pytest.raises(RuntimeError, match="larger interval"):
        ax.get_xticks()


def test_hijri_locator_outside_the_calendar():
    ax = dated_axis(datetime.date(1800, 1, 1), datetime.date(1810, 1, 1))
    ax.xaxis.set_major_locator(HijriLocator())
    assert list(ax.get_xticks()) == []


def test_bymonth_is_checked():
    with pytest.raises(ValueError, match="1 to 12"):
        HijriLocator(bymonth=13)
