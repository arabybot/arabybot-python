# mpl-arabic

Charts that read from right to left, for Matplotlib 3.11 and newer.

Since version 3.11 Matplotlib joins Arabic letters and orders mixed text by itself. The rest of an Arabic chart is still left to
you: the y axis stands on the left, legends put the marker before the text, months come out in English. This package does that part
in one line:

```python
import matplotlib.pyplot as plt
from mpl_arabic import rtl

fig, ax = plt.subplots()
ax.bar(["القاهرة", "الرياض", "دبي", "عمّان"], [1430, 1250, 980, 610], label="iPhone 17 متوفر الآن")
ax.legend()

rtl(fig)
fig.savefig("bars.png")
```

| Before | After `rtl(fig)` |
| --- | --- |
| ![Bar chart with the y axis on the left and Cairo as the first bar on the left](https://raw.githubusercontent.com/arabybot/mpl-arabic/main/docs/images/bars-before.png) | ![The same chart mirrored: the y axis on the right and Cairo as the first bar on the right](https://raw.githubusercontent.com/arabybot/mpl-arabic/main/docs/images/bars.png) |

Documentation: <https://arabybot.com/docs/mpl-arabic/>. In Arabic: <https://arabybot.com/guides/arabic-matplotlib>

## Install

```
pip install mpl-arabic
pip install "mpl-arabic[hijri]"   # with Hijri dates
```

It needs Python 3.11 and Matplotlib 3.11.

## What it does

- **Layout.** `rtl()` moves the y axis with its ticks, label and spine to the other side and lets the x axis run from the right.
  Titles, notes, legends and the columns of subplots move with it. Pass `x=False` for a chart that must keep its direction.
- **Digits.** `rtl(fig, digits=True)` writes ١٬٢٥٠٫٥ for 1,250.5 on all axes and in all texts. `ArabicFormatter` does it for one
  axis, `number` for bar labels, `digits` for any text.
- **Month names of each country.** July is يوليو in Egypt, تموز in Iraq, جويلية in Tunisia and يوليوز in Morocco:
  `ArabicDateFormatter("%d %B", "IQ")`. The names do not depend on the locales installed on the computer.
- **Hijri dates.** `HijriLocator` puts ticks on the first day of Hijri months and `HijriDateFormatter` writes them, by the
  Umm al-Qura calendar.
- **Mixed lines.** `mark("iPhone 17 متوفر")` makes a line that begins with a Latin word start from the right. `rtl()` does it to every
  text of the chart.

It works on finished charts, so pandas and seaborn plots can be turned too.

## If your code uses arabic_reshaper and get_display

Most tutorials pass every Arabic text through `get_display(arabic_reshaper.reshape(text))`. That was needed up to Matplotlib 3.10.
From 3.11 on it turns the text backwards. Remove both calls and give Matplotlib the plain text.

## Development

```
pip install -e ".[hijri]" pytest babel pandas seaborn
pytest
python docs/pictures.py   # draws the pictures of the documentation from examples/
```

MIT licence. Made by [ArabyBot](https://arabybot.com/?lang=en).
