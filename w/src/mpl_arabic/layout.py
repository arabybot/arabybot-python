"""The mirrored layout."""

from matplotlib.axes import Axes
from matplotlib.dates import AutoDateFormatter
from matplotlib.figure import FigureBase
from matplotlib.text import Text

from .dates import ArabicConciseDateFormatter
from .numbers import digits as arabic_digits
from .numbers import wrap
from .text import has_arabic, mark


def rtl(target, *, x=True, columns=True, digits=False, country="EG"):
    """
    Turn a finished chart into one that reads from right to left. Call it last, just before ``savefig`` or ``show``.

    The y axis moves to the other side with its ticks, label and spine, the x axis runs from the right, legends put the marker on
    the right of its text, and lines that mix Arabic with another language start from the right.

    Parameters
    ----------
    target : Figure, SubFigure, Axes or a list of Axes
        A figure also gets its columns of subplots in the opposite order.
    x : bool
        Let the x axis run from the right. Give ``False`` for a time axis or a map that must keep its direction.
    columns : bool
        Reverse the columns of subplots of a figure.
    digits : bool
        Write the numbers on the axes and in all texts with Arabic digits.
    country : str
        Whose month names a date axis gets if it still has Matplotlib's automatic formatter.

    Returns
    -------
    The same object. A chart that was already turned is left alone.
    """
    if isinstance(target, FigureBase):
        axes = [ax for ax in target.get_axes() if not hasattr(ax, "_colorbar")]
        if columns and not getattr(target, "_mpl_arabic_rtl", False):
            _reverse_columns(axes)
        target._mpl_arabic_rtl = True
        legends, texts = list(target.legends), [t for t in target.findobj(Text) if t.axes is None]
    else:
        axes = [target] if isinstance(target, Axes) else list(target)
        legends, texts = [], []

    done = set()
    for ax in axes:
        if getattr(ax, "_mpl_arabic_rtl", False):
            continue
        ax._mpl_arabic_rtl = True
        if ax.name == "rectilinear":
            _swap_y(ax)
            if x and id(ax) not in done:
                ax.xaxis.set_inverted(not ax.xaxis.get_inverted())
                done.update(id(other) for other in ax.get_shared_x_axes().get_siblings(ax))
        for axis in ax._axis_map.values():
            _names_and_digits(axis, digits, country)
        if ax.get_legend() is not None:
            legends.append(ax.get_legend())
        texts += ax.findobj(Text)

    for legend in legends:
        _turn_legend(legend)
    for text in texts:
        _turn_text(text, digits)
    return target


def _reverse_columns(axes):
    grids = {}
    for ax in axes:
        spec = ax.get_subplotspec()
        if spec is not None:
            grids.setdefault(id(spec.get_gridspec()), (spec.get_gridspec(), []))[1].append((ax, spec))
    for grid, members in grids.values():
        width = grid.ncols
        if width < 2:
            continue
        for ax, spec in members:
            rows, cols = spec.rowspan, spec.colspan
            ax.set_subplotspec(grid[rows.start : rows.stop, width - cols.stop : width - cols.start])
        ratios = grid.get_width_ratios()
        if ratios is not None:
            grid.set_width_ratios(list(ratios)[::-1])


def _swap_y(ax):
    axis = ax.yaxis
    now = axis.get_ticks_position()
    if now in ("left", "default", "right"):
        side = "left" if now == "right" else "right"
        getattr(axis, f"tick_{side}")()
        axis.set_offset_position(side)
    label = axis.get_label_position()
    axis.set_label_position("left" if label == "right" else "right")

    left, right = ax.spines["left"], ax.spines["right"]
    seen = left.get_visible(), right.get_visible()
    if seen[0] != seen[1]:
        left.set_visible(seen[1])
        right.set_visible(seen[0])


def _names_and_digits(axis, digits, country):
    major = axis.get_major_formatter()
    if isinstance(major, AutoDateFormatter):
        axis.set_major_formatter(ArabicConciseDateFormatter(axis.get_major_locator(), country, digits=digits))
    elif digits:
        axis.set_major_formatter(wrap(major))
    if digits:
        axis.set_minor_formatter(wrap(axis.get_minor_formatter()))


def _turn_legend(legend):
    """Put each marker to the right of its text, the lines flush right and the first column on the right."""
    if getattr(legend, "_mpl_arabic_rtl", False):
        return
    legend._mpl_arabic_rtl = True
    box = legend.get_children()[0]
    table = box.get_children()[-1]
    for column in table.get_children():
        for entry in column.get_children():
            entry.get_children().reverse()
        column.align = "right"
    table.get_children().reverse()
    if legend.get_alignment() == "left":
        legend.set_alignment("right")


def _turn_text(text, digits):
    content = text.get_text()
    if not content or text.get_usetex():
        return
    changed = mark(content)
    if digits and "$" not in changed:
        changed = arabic_digits(changed)
    if changed != content:
        text.set_text(changed)
    if "\n" in changed and has_arabic(changed) and text.get_horizontalalignment() == "left":
        text.set_multialignment("right")
