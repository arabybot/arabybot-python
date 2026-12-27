---
myst:
  html_meta:
    description: Turn a Matplotlib bar chart to read from right to left with one call of rtl, and see what moves.
---

# Your first chart

Draw the chart as you always do, with plain Arabic strings, and call `rtl()` at the end:

```{literalinclude} ../examples/bars.py
:language: python
:start-at: import
```

![Bar chart of four cities, read from right to left](images/bars.png)

What `rtl()` did:

- The y axis went to the right side, with its ticks, its label and its spine.
- The x axis runs from the right, so the first city stands beside the y axis.
- The title that was at the left end is at the right end.
- The legend moved from the upper right to the upper left corner, and its marker stands to the right of the text.
- The legend text begins with a Latin word. Matplotlib had laid it out from left to right, which put "iPhone 17" at the wrong end.

## Call it last

`rtl()` works on what is already in the chart. A title or a legend that you add afterwards is not turned. So call it once, just
before `savefig` or `show`. A second call changes nothing.

It takes a figure, one axes or a list of axes:

```python
rtl(fig)
rtl(ax)
rtl([ax1, ax2])
```

## Several charts in one figure

With a figure, the columns of subplots change places too, together with their widths. The first chart is then the one on the right.
To leave the columns where they are, write `rtl(fig, columns=False)`.
