"""The mirrored layout."""

from matplotlib.axes import Axes
from matplotlib.dates import AutoDateFormatter, ConciseDateFormatter, DateFormatter
from matplotlib.figure import FigureBase
from matplotlib.text import Annotation, Text
from matplotlib.transforms import Bbox

from .dates import ArabicConciseDateFormatter, ArabicDateFormatter
from .numbers import digits as arabic_digits
from .numbers import wrap
from .text import has_arabic, mark

_OTHER = {"left": "right", "right": "left"}
# Matplotlib's codes for the places of a legend: 1 is upper right, 2 is upper left, and so on.
_OTHER_PLACE = {1: 2, 2: 1, 3: 4, 4: 3, 5: 6, 6: 7, 7: 6}


def rtl(target, *, x=True, columns=True, digits=False, country="EG"):
    """
    Turn a finished chart into one that reads from right to left. Call it last, just before ``savefig`` or ``show``.

    The y axis moves to the other side with its ticks, label and spine, and the x axis runs from the right. Notes, titles and
    legends move with it. Legends put the marker on the right of its text, date axes get Arabic month names, and lines that mix
    Arabic with another language start from the right.

    Parameters
    ----------
    target : Figure, SubFigure, Axes or a list of Axes
        A figure also gets its columns of subplots in the opposite order.
    x : bool
        Let the x axis run from the right. Give ``False`` for a chart that must keep its direction.
        Axes that show a photograph always keep it.
    columns : bool
        Reverse the columns of subplots of a figure.
    digits : bool
        Write the numbers on the axes and in all texts with Arabic digits.
    country : str
        Two-letter country code. It decides the month names.

    Returns
    -------
    The same object. A chart that was already turned is left alone.
    """
    legends, texts = [], []
    if isinstance(target, FigureBase):
        axes = target.get_axes()
        if not getattr(target, "_mpl_arabic_rtl", False):
            if columns:
                _reverse_columns([ax for ax in axes if not hasattr(ax, "_colorbar")])
            legends = [(legend, columns and len(axes) > 1) for legend in target.legends]
        target._mpl_arabic_rtl = True
        texts = [text for text in target.findobj(Text) if text.axes is None]
    else:
        axes = [target] if isinstance(target, Axes) else list(target)

    turned = set()  # axes with a shared x axis are turned once, together
    for ax in axes:
        if getattr(ax, "_mpl_arabic_rtl", False):
            continue
        ax._mpl_arabic_rtl = True
        mirrored = _turn_axes(ax, x, turned, digits, country)
        if ax.get_legend() is not None:
            legends.append((ax.get_legend(), mirrored))
        texts += ax.findobj(Text)

    for legend, mirrored in legends:
        _turn_legend(legend, mirrored)
    for text in texts:
        _turn_text(text, digits)
    return target


def _turn_axes(ax, x, turned, digits, country):
    for axis in ax._axis_map.values():
        _names_and_digits(axis, digits, country)
    if ax.name != "rectilinear" or hasattr(ax, "_colorbar"):
        return False
    _swap_y(ax)
    if not x or any(_is_photo(image) for image in ax.images):
        return False
    if ax not in turned:
        ax.xaxis.set_inverted(not ax.xaxis.get_inverted())
        turned.update(ax.get_shared_x_axes().get_siblings(ax))
    _mirror_notes(ax)
    return True


def _is_photo(image):
    shape = getattr(image.get_array(), "shape", ())
    return len(shape) == 3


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
        ratios = grid.get_width_ratios()
        if ratios is not None:
            grid.set_width_ratios(list(ratios)[::-1])
        for ax, spec in members:
            rows, cols = spec.rowspan, spec.colspan
            ax.set_subplotspec(grid[rows.start : rows.stop, width - cols.stop : width - cols.start])


def _swap_y(ax):
    axis = ax.yaxis
    now = axis.get_ticks_position()
    if now in ("left", "default", "right"):
        side = "left" if now == "right" else "right"
        getattr(axis, f"tick_{side}")()
        axis.set_offset_position(side)
    axis.set_label_position(_OTHER[axis.get_label_position()])

    left, right = ax.spines["left"], ax.spines["right"]
    seen = left.get_visible(), right.get_visible()
    if seen[0] != seen[1]:
        left.set_visible(seen[1])
        right.set_visible(seen[0])


def _swap_alignment(text):
    now = text.get_horizontalalignment()
    if now in _OTHER:
        text.set_horizontalalignment(_OTHER[now])


def _mirror_notes(ax):
    """Move everything that was placed by hand to the mirrored place: notes, titles, and what stands at an end of the axis."""
    for text in ax.texts:
        if isinstance(text, Annotation):
            _mirror_annotation(text)
        elif text.get_transform() == ax.transAxes:
            text.set_x(1 - text.get_position()[0])
            _swap_alignment(text)
        elif text.get_transform().contains_branch(ax.transData):
            _swap_alignment(text)
    for text in (getattr(ax, "_left_title", None), getattr(ax, "_right_title", None), ax.xaxis.label, ax.xaxis.offsetText):
        if text is not None:
            text.set_x(1 - text.get_position()[0])
            _swap_alignment(text)


def _mirror_annotation(text):
    place = text.anncoords
    if not isinstance(place, str):
        return
    x, y = text.xyann
    if place.startswith("offset"):
        text.xyann = (-x, y)
    elif place == "axes fraction":
        text.xyann = (1 - x, y)
    elif place != "data":
        return
    if text.xycoords == "axes fraction" and text.xy is not text.xyann:
        text.xy = (1 - text.xy[0], text.xy[1])
    _swap_alignment(text)


def _names_and_digits(axis, digits, country):
    major = axis.get_major_formatter()
    if isinstance(major, AutoDateFormatter):
        axis.set_major_formatter(ArabicConciseDateFormatter(axis.get_major_locator(), country, digits=digits, tz=major._tz))
    elif type(major) is ConciseDateFormatter:
        axis.set_major_formatter(
            ArabicConciseDateFormatter(
                axis.get_major_locator(), country, digits=digits, tz=major._tz, formats=major.formats,
                zero_formats=major.zero_formats, offset_formats=major.offset_formats, show_offset=major.show_offset,
            )
        )  # fmt: skip
    elif type(major) is DateFormatter:
        axis.set_major_formatter(ArabicDateFormatter(major.fmt, country, digits=digits, tz=major.tz))
    elif digits and not isinstance(major, (ArabicDateFormatter, ArabicConciseDateFormatter)):
        axis.set_major_formatter(wrap(major))
    if digits:
        axis.set_minor_formatter(wrap(axis.get_minor_formatter()))


def _turn_legend(legend, mirrored):
    """Put each marker to the right of its text, the lines flush right and the first column on the right."""
    if getattr(legend, "_mpl_arabic_rtl", False):
        return
    legend._mpl_arabic_rtl = True
    table = legend.get_children()[0].get_children()[-1]
    for column in table.get_children():
        for entry in column.get_children():
            entry.get_children().reverse()
        column.align = "right"
    table.get_children().reverse()
    if legend.get_alignment() == "left":
        legend.set_alignment("right")

    if not mirrored:
        return
    if legend._bbox_to_anchor is not None:
        parent = legend.axes.transAxes if legend.isaxes else legend.parent.transSubfigure
        box = legend.get_bbox_to_anchor().transformed(parent.inverted())
        legend.set_bbox_to_anchor(Bbox.from_extents(1 - box.x1, box.y0, 1 - box.x0, box.y1), parent)
    if legend._loc in _OTHER_PLACE:
        legend.set_loc(_PLACES[_OTHER_PLACE[legend._loc]])


_PLACES = {1: "upper right", 2: "upper left", 3: "lower left", 4: "lower right", 6: "center left", 7: "center right"}


def _turn_text(text, digits):
    content = text.get_text()
    if not content or text.get_usetex():
        return
    changed = mark(content)
    if digits and "$" not in changed:
        changed = arabic_digits(changed)
    if changed != content:
        text.set_text(changed)
    # Several lines hang together on the right, unless they are centred.
    free = text._multialignment in (None, "left") and text.get_horizontalalignment() != "center"
    if free and "\n" in changed and has_arabic(changed):
        text.set_multialignment("right")
