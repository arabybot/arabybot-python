import datetime

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import numpy as np
import pytest

from mpl_arabic import ArabicFormatter, rtl
from mpl_arabic.text import RLM


def draw(fig):
    fig.canvas.draw()
    return fig.canvas.get_renderer()


def middle(artist):
    box = artist.get_window_extent()
    return (box.x0 + box.x1) / 2


def test_y_axis_changes_sides():
    fig, ax = plt.subplots()
    ax.plot([1, 2, 3])
    ax.set_ylabel("القيمة")
    ax.spines[["top", "right"]].set_visible(False)
    assert rtl(ax) is ax
    draw(fig)
    assert middle(ax.yaxis.label) > ax.bbox.x1
    assert all(label.get_window_extent().x0 > ax.bbox.x1 for label in ax.get_yticklabels() if label.get_text())
    assert ax.spines["right"].get_visible()
    assert not ax.spines["left"].get_visible()


def test_hidden_labels_stay_hidden():
    fig, axes = plt.subplots(1, 2, sharey=True)
    rtl(fig)
    draw(fig)
    assert axes[0].yaxis.get_tick_params()["labelright"]
    assert not axes[1].yaxis.get_tick_params()["labelright"]


def test_x_axis_runs_from_the_right():
    fig, ax = plt.subplots()
    bars = ax.bar(["أ", "ب", "ج"], [1, 2, 3])
    rtl(ax)
    draw(fig)
    assert middle(bars[0]) > middle(bars[1]) > middle(bars[2])


def test_x_axis_can_stay():
    fig, ax = plt.subplots()
    bars = ax.bar(["أ", "ب"], [1, 2])
    rtl(ax, x=False)
    draw(fig)
    assert middle(bars[0]) < middle(bars[1])


def test_twice_is_once():
    fig, ax = plt.subplots()
    ax.plot([1, 2], label="خط")
    ax.legend()
    rtl(rtl(fig))
    rtl(ax)
    assert ax.xaxis.get_inverted()
    assert ax.yaxis.get_ticks_position() == "right"


def test_shared_axis_is_turned_once():
    fig, axes = plt.subplots(2, 1, sharex=True)
    rtl(fig)
    assert all(ax.xaxis.get_inverted() for ax in axes)


def test_twin_axes():
    fig, ax = plt.subplots()
    other = ax.twinx()
    rtl(fig)
    draw(fig)
    assert ax.yaxis.get_ticks_position() == "right"
    assert other.yaxis.get_ticks_position() == "left"
    assert ax.xaxis.get_inverted()


def test_columns_are_reversed():
    fig, axes = plt.subplots(1, 3, width_ratios=[1, 2, 3])
    rtl(fig)
    draw(fig)
    first, second, third = (ax.get_position() for ax in axes)
    assert first.x0 > second.x0 > third.x0
    assert third.width == pytest.approx(3 * first.width)


def test_columns_can_stay():
    fig, axes = plt.subplots(1, 2)
    rtl(fig, columns=False)
    assert axes[0].get_position().x0 < axes[1].get_position().x0


def test_mosaic_with_spans():
    fig, axes = plt.subplot_mosaic("AAB;CDB")
    rtl(fig)
    draw(fig)
    assert axes["B"].get_position().x1 < axes["A"].get_position().x0
    assert axes["C"].get_position().x0 > axes["D"].get_position().x0


@pytest.mark.parametrize("columns", [1, 2])
def test_legend(columns):
    fig, ax = plt.subplots()
    lines = [ax.plot([1, 2], label=name)[0] for name in ("الأول", "iPhone 17 الثاني")]
    legend = ax.legend(ncols=columns, loc="upper left", title="المنتج")
    rtl(ax)
    draw(fig)
    for handle, text in zip(legend.legend_handles, legend.get_texts(), strict=True):
        assert middle(handle) > text.get_window_extent().x1
    first, second = legend.get_texts()
    assert second.get_text().startswith(RLM)
    if columns == 1:
        assert first.get_window_extent().x1 == pytest.approx(second.get_window_extent().x1, abs=2)
    else:
        assert middle(first) > middle(second)
    assert middle(legend) > middle(ax)
    assert len(lines) == 2


def test_legend_outside_the_axes():
    fig, ax = plt.subplots()
    ax.plot([1, 2], label="خط")
    legend = ax.legend(loc="upper left", bbox_to_anchor=(1.02, 1))
    rtl(ax)
    draw(fig)
    assert legend.get_window_extent().x1 < ax.bbox.x0


def test_notes_grow_the_other_way():
    fig, ax = plt.subplots()
    ax.plot([0, 10], [0, 10])
    plain = ax.text(2, 2, "ملاحظة")
    shifted = ax.annotate("أعلى قيمة", (5, 5), xytext=(20, 0), textcoords="offset points", arrowprops={"arrowstyle": "->"})
    corner = ax.text(0.02, 0.9, "أ", transform=ax.transAxes)
    rtl(ax)
    draw(fig)
    assert plain.get_window_extent().x1 == pytest.approx(ax.transData.transform((2, 2))[0], abs=2)
    assert shifted.get_window_extent().x1 < ax.transData.transform((5, 5))[0]
    assert middle(corner) > middle(ax)


def test_labels_of_horizontal_bars():
    fig, ax = plt.subplots()
    bars = ax.barh(["أ", "ب"], [5, 9])
    labels = ax.bar_label(bars, padding=3)
    rtl(ax)
    draw(fig)
    for bar, label in zip(bars, labels, strict=True):
        assert label.get_window_extent().x1 < bar.get_window_extent().x0


def test_title_on_the_left_moves_to_the_right():
    fig, ax = plt.subplots()
    ax.set_title("عنوان", loc="left")
    rtl(ax)
    draw(fig)
    title = next(text for text in ax.findobj(plt.Text) if text.get_text() == "عنوان")
    assert title.get_window_extent().x1 == pytest.approx(ax.bbox.x1, abs=2)


def test_photographs_are_not_mirrored():
    _, axes = plt.subplots(1, 2)
    axes[0].imshow(np.zeros((4, 4, 3)))
    axes[1].imshow(np.zeros((4, 4)))
    rtl(axes)
    assert not axes[0].xaxis.get_inverted()
    assert axes[1].xaxis.get_inverted()


def test_date_axes_get_arabic_names():
    dates = [datetime.date(2026, 2, 1), datetime.date(2026, 8, 1)]
    fig, axes = plt.subplots(3, 1)
    for ax in axes:
        ax.plot(dates, [0, 1])
    axes[1].xaxis.set_major_formatter(mdates.ConciseDateFormatter(axes[1].xaxis.get_major_locator(), show_offset=False))
    axes[2].xaxis.set_major_formatter(mdates.DateFormatter("%b %Y"))
    rtl(fig, country="LB")
    draw(fig)
    seen = [[label.get_text() for label in ax.get_xticklabels()] for ax in axes]
    assert "أيار" in seen[0]
    assert "أيار" in seen[1]
    assert "أيار 2026" in seen[2]


def test_digits_everywhere():
    fig, ax = plt.subplots()
    ax.imshow(np.arange(4).reshape(2, 2))
    fig.colorbar(ax.images[0])
    fig.suptitle("تقرير 2026")
    ax.set_title("أول 10 أيام")
    rtl(fig, digits=True)
    draw(fig)
    assert fig.get_suptitle() == "تقرير ٢٠٢٦"
    assert ax.get_title() == "أول ١٠ أيام"
    for one in fig.axes:
        for label in one.get_yticklabels() + one.get_xticklabels():
            assert not any(digit in label.get_text() for digit in "0123456789")


def test_users_formatter_is_kept():
    _, ax = plt.subplots()
    mine = ArabicFormatter()
    ax.yaxis.set_major_formatter(mine)
    rtl(ax, digits=True)
    assert ax.yaxis.get_major_formatter() is mine


def test_other_projections():
    fig = plt.figure()
    polar = fig.add_subplot(1, 2, 1, projection="polar")
    solid = fig.add_subplot(1, 2, 2, projection="3d")
    polar.plot([0, 1], [0, 1], label="خط")
    polar.legend()
    solid.plot([0, 1], [0, 1], [0, 1])
    rtl(fig, digits=True)
    draw(fig)
    assert polar.get_position().x0 > solid.get_position().x0


def test_pandas_and_seaborn():
    pandas = pytest.importorskip("pandas")
    seaborn = pytest.importorskip("seaborn")
    table = pandas.DataFrame(
        {"المدينة": ["القاهرة", "دبي"] * 2, "المبيعات": [5, 7, 6, 8], "السنة": ["2025", "2025", "2026", "2026"]}
    )
    ax = seaborn.barplot(table, x="المدينة", y="المبيعات", hue="السنة")
    rtl(ax, digits=True)
    draw(ax.figure)
    assert [text.get_text() for text in ax.get_legend().get_texts()] == ["٢٠٢٥", "٢٠٢٦"]
    ax = table.plot.bar(x="المدينة", y="المبيعات")
    rtl(ax)
    draw(ax.figure)
    assert ax.xaxis.get_inverted()


def test_seaborn_grid_and_pandas_dates():
    pandas = pytest.importorskip("pandas")
    seaborn = pytest.importorskip("seaborn")
    table = pandas.DataFrame({"المدينة": ["القاهرة", "دبي"] * 2, "المبيعات": [5, 7, 6, 8], "السنة": [2025, 2025, 2026, 2026]})
    grid = seaborn.catplot(table, x="المدينة", y="المبيعات", col="السنة", kind="bar")
    rtl(grid.figure)
    draw(grid.figure)
    assert grid.axes.flat[0].get_position().x0 > grid.axes.flat[1].get_position().x0
    days = pandas.DataFrame({"الطلبات": range(200)}, index=pandas.date_range("2026-01-01", periods=200))
    ax = days.plot(x_compat=True)
    rtl(ax, country="SY")
    draw(ax.figure)
    assert "أيار" in [label.get_text() for label in ax.get_xticklabels()]
