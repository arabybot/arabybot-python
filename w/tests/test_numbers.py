import matplotlib.pyplot as plt
import pytest
from matplotlib.ticker import FuncFormatter, PercentFormatter

from mpl_arabic import ArabicFormatter, digits, number
from mpl_arabic.text import ALM


@pytest.mark.parametrize(
    ("western", "arabic"),
    [
        ("1,250.5", "١٬٢٥٠٫٥"),
        ("1,250,000.75", "١٬٢٥٠٬٠٠٠٫٧٥"),
        ("20%", "٢٠٪" + ALM),
        ("-5", ALM + "-٥"),
        ("\u22125", ALM + "-٥"),
        ("27/12/2026", "٢٧/١٢/٢٠٢٦"),
        ("2026-12-27", "٢٠٢٦-١٢-٢٧"),
        ("10:30", "١٠:٣٠"),
        ("من 5 إلى 10 أيام", "من ٥ إلى ١٠ أيام"),
        ("بين 5-10 أيام", "بين ٥-١٠ أيام"),
        ("في 2025, 2026", "في ٢٠٢٥, ٢٠٢٦"),
        ("بلغت 5.", "بلغت ٥."),
        ("(-3)", f"({ALM}-٣)"),
        ("iPhone 17 متوفر", "iPhone 17 متوفر"),
        ("COVID-19", "COVID-19"),
        ("v2.5", "v2.5"),
        ("Q1 2026", "Q1 ٢٠٢٦"),
        ("بلا أرقام", "بلا أرقام"),
        ("", ""),
    ],
)
def test_digits(western, arabic):
    assert digits(western) == arabic


def test_number():
    assert number(1250) == "١٬٢٥٠"
    assert number(980.5) == "٩٨٠٫٥"
    assert number(-0.001) == "٠"
    assert number(3, 2) == "٣٫٠٠"
    assert number(12.5, percent=True) == "١٢٫٥٪" + ALM
    assert number(1250.456, arabic_digits=False) == "1,250.46"


def labels(axis):
    axis.figure.canvas.draw()
    return [label.get_text() for label in axis.get_ticklabels()]


def test_formatter_on_an_axis():
    _, ax = plt.subplots()
    ax.set_ylim(-1, 1)
    ax.set_yticks([-1, 0, 0.5])
    ax.yaxis.set_major_formatter(ArabicFormatter())
    assert labels(ax.yaxis) == [ALM + "-١٫٠", "٠٫٠", "٠٫٥"]


def test_offset_is_converted():
    _, ax = plt.subplots()
    ax.plot([0, 1], [1e9, 3e9])
    ax.yaxis.set_major_formatter(ArabicFormatter())
    labels(ax.yaxis)
    assert ax.yaxis.get_offset_text().get_text().startswith("١")


def test_wraps_other_formatters():
    _, ax = plt.subplots()
    ax.set_yticks([0.25])
    ax.yaxis.set_major_formatter(ArabicFormatter(PercentFormatter(1)))
    assert labels(ax.yaxis) == ["٢٥٪" + ALM]
    ax.yaxis.set_major_formatter(ArabicFormatter(FuncFormatter(lambda x, _: f"{x:.2f} كجم")))
    assert labels(ax.yaxis) == ["٠٫٢٥ كجم"]


def test_powers_stay_as_they_are():
    _, ax = plt.subplots()
    ax.set_yscale("log")
    ax.set_ylim(1, 1000)
    before = labels(ax.yaxis)
    ax.yaxis.set_major_formatter(ArabicFormatter(ax.yaxis.get_major_formatter()))
    assert labels(ax.yaxis) == before
