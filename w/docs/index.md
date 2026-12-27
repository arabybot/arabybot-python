---
myst:
  html_meta:
    description: mpl-arabic turns Matplotlib charts to read from right to left, with Arabic digits, the month names of each country and Hijri dates.
---

# mpl-arabic

Matplotlib joins Arabic letters by itself since version 3.11. The chart around the text still reads from left to right: the y axis
stands on the left, the first bar is the leftmost one, the legend puts its marker before the text and months come out in English.

`rtl()` turns a finished chart around:

```python
from mpl_arabic import rtl

rtl(fig)
```

![Bar chart with the y axis on the left. The first city is on the left, the legend text begins with the wrong word.](images/bars-before.png)

![The same chart after rtl: the y axis is on the right, the first city is on the right, the legend reads correctly.](images/bars.png)

## Where to begin

- [Install](install.md) it, then turn your [first chart](first-chart.md).
- Take what you need from the guides: [Arabic digits](howto/digits.md), [month names](howto/months.md),
  [Hijri dates](howto/hijri.md), [charts that keep their direction](howto/direction.md), [fonts](howto/fonts.md),
  [pandas and seaborn](howto/pandas-seaborn.md).
- Your code uses `arabic_reshaper` and `get_display`, and the text is backwards now? See [the old recipe](old-recipe.md).
- Every function with its parameters is in the [reference](reference/api.md).

The same subject in Arabic: [a guide to Arabic text and charts in Matplotlib](https://arabybot.com/guides/arabic-matplotlib).

Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. MIT licence.

```{toctree}
:hidden:

install
first-chart
old-recipe
troubleshooting
```

```{toctree}
:hidden:
:caption: Guides

howto/digits
howto/months
howto/hijri
howto/direction
howto/fonts
howto/pandas-seaborn
```

```{toctree}
:hidden:
:caption: Reference

reference/api
changelog
```
