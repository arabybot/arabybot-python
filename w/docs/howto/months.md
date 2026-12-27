---
myst:
  html_meta:
    description: Arabic month names on a Matplotlib date axis, by country. July is يوليو in Egypt, تموز in Iraq, جويلية in Tunisia and يوليوز in Morocco.
---

# Month names by country

A date axis with Matplotlib's automatic labels gets Arabic month names from `rtl()`. `country` decides which ones:

```python
rtl(fig, country="IQ")
```

![One date axis with the month names of Egypt, Iraq, Tunisia and Morocco](../images/months.png)

| `country` | July |
| --- | --- |
| `EG`, and every code that is not in this table | يوليو |
| `IQ`, `JO`, `LB`, `PS`, `SY` | تموز |
| `DZ`, `TN` | جويلية |
| `MA` | يوليوز |
| `MR` | يوليو, but August is أغشت |

The names come from Unicode's locale data and are part of the package. `strftime` takes its names from the locales of the operating
system, and on most servers there is no Arabic one.

## Your own format

```python
from mpl_arabic import ArabicDateFormatter

ax.xaxis.set_major_formatter(ArabicDateFormatter("%d %B %Y", "TN"))   # 05 جويلية 2026
```

The format is the one of `strftime`. `%B` and `%b` both give the full name of the month, `%A` and `%a` that of the day, because Arabic has no
short forms in common use. `%p` gives ص or م.

`ArabicConciseDateFormatter` is the Arabic version of Matplotlib's
[ConciseDateFormatter](inv:matplotlib:py:class#matplotlib.dates.ConciseDateFormatter), which writes the year only where it changes. It is
what `rtl()` uses.
