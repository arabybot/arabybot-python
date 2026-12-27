---
myst:
  html_meta:
    description: Which Matplotlib charts should not be mirrored for Arabic readers, and how to keep the direction of the x axis.
---

# Charts that keep their direction

Not every Arabic chart runs from the right. Many Arabic newspapers and most scientific papers let time and coordinates run from the left, as the
rest of the world does. With `x=False` the x axis stays, and everything else is turned:

```python
rtl(ax, x=False)
```

The y axis is then on the right, legends and texts read correctly, and the line still rises to the right.

A few things are never mirrored:

- **Photographs.** Axes with a colour picture from `imshow` keep their direction. A matrix with a colour map is turned like any other data.
- **Polar and 3D axes.** Only their digits, texts and legends change.
- **Colour bars.** They stay beside their chart.

![A line chart with a note and a legend beside it, mirrored](../images/notes.png)

Notes follow their points. `annotate` with an offset grows to the other side, text placed in axes coordinates goes to the opposite corner, and a
legend outside of the chart changes sides, because the y axis needs the place.
