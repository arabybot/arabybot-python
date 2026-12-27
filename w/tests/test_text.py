import pytest

from mpl_arabic import MONTHS, WEEKDAYS, has_arabic, mark
from mpl_arabic.text import HIJRI_MONTHS, RLM


@pytest.mark.parametrize(
    ("line", "marked"),
    [
        ("iPhone 17 متوفر", True),
        ("20% KPI ارتفاع", True),
        ("متوفر iPhone 17", False),
        ("2026: تقرير", False),
        ("Sales 2026", False),
        ("2026", False),
        ("$x^2$ مساحة", False),
        ("", False),
    ],
)
def test_mark(line, marked):
    assert mark(line) == (RLM + line if marked else line)
    assert mark(mark(line)) == mark(line)


def test_mark_works_line_by_line():
    assert mark("KPI أعلى قيمة\nفي مارس\nSales") == RLM + "KPI أعلى قيمة\nفي مارس\nSales"


def test_has_arabic():
    assert has_arabic("سعر")
    assert not has_arabic("١٢٣")
    assert not has_arabic("price")


def test_names_are_complete():
    assert all(len(names) == 12 == len(set(names)) for names in MONTHS.values())
    assert len(set(WEEKDAYS)) == 7
    assert len(set(HIJRI_MONTHS)) == 12


def test_names_agree_with_cldr():
    babel = pytest.importorskip("babel")
    for country, names in MONTHS.items():
        cldr = babel.Locale.parse(f"ar_{country}").months["format"]["wide"]
        assert [cldr[month] for month in range(1, 13)] == list(names), country
    days = babel.Locale.parse("ar_EG").days["format"]["wide"]
    assert [days[day] for day in (6, 0, 1, 2, 3, 4, 5)] == WEEKDAYS
