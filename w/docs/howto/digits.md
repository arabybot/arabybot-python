---
myst:
  html_meta:
    description: Write Arabic digits on Matplotlib axes, bar labels and titles, with the Arabic decimal and thousands separators.
---

# Arabic digits

`digits=True` writes the numbers of the whole chart with Arabic digits:

```{literalinclude} ../../examples/digits.py
:language: python
:start-at: import
```

![Two charts with Arabic digits on all axes](../images/digits.png)

1,250.5 becomes ١٬٢٥٠٫٥, with the Arabic separators for thousands and decimals. Minus and percent signs stand where Arabic readers expect
them, as in Unicode's locale data.

A number that belongs to a Latin word stays: `iPhone 17`, `COVID-19`, `v2.5`.

## Only one axis

```python
from matplotlib.ticker import PercentFormatter
from mpl_arabic import ArabicFormatter

ax.yaxis.set_major_formatter(ArabicFormatter())
ax.yaxis.set_major_formatter(ArabicFormatter(PercentFormatter(1)))
```

`ArabicFormatter` takes any Matplotlib formatter and changes only the digits in its labels.

## Bar labels and texts

```python
from mpl_arabic import digits, number

ax.bar_label(bars, fmt=number)                      # ١٬٢٥٠٫٥
ax.set_title(f"المتوسط {number(12.345, 1)} كجم")     # ١٢٫٣
ax.text(2, 5, digits("من 5 إلى 10 أيام"))             # من ٥ إلى ١٠ أيام
```

Which digits a chart needs depends on its readers. Books and newspapers in Egypt, Iraq and the Gulf often use ١٢٣, those in Morocco,
Algeria and Tunisia 123.
