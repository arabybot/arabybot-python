---
myst:
  html_meta:
    description: Turn pandas and seaborn charts to read from right to left, and get Arabic month names on a pandas date axis.
---

# pandas and seaborn

Both draw with Matplotlib, so the finished chart can be turned like any other:

```python
ax = seaborn.barplot(table, x="المدينة", y="المبيعات", hue="السنة")
rtl(ax, digits=True)
```

```python
ax = table.plot.bar(x="المدينة", y="المبيعات")
rtl(ax)
```

seaborn's figure-level functions return a grid. Give `rtl` its figure:

```python
grid = seaborn.catplot(table, x="المدينة", y="المبيعات", col="السنة", kind="bar")
rtl(grid.figure)
```

## Dates in pandas

On a date index pandas writes the labels itself, with English months. `x_compat=True` leaves them to Matplotlib, and `rtl` can then translate
them:

```python
ax = table.plot(x_compat=True)
rtl(ax, country="SY")
```
