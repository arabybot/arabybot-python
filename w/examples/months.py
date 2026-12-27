"""One date axis with the month names of four countries."""

import datetime

import matplotlib.dates as mdates
import matplotlib.pyplot as plt

from mpl_arabic import ArabicDateFormatter, mark

days = [datetime.date(2026, 5, 1) + datetime.timedelta(days=day) for day in range(190)]
fig, axes = plt.subplots(4, 1, figsize=(7.5, 3.6), layout="constrained")
for ax, (country, name) in zip(axes, [("EG", "مصر"), ("IQ", "العراق"), ("TN", "تونس"), ("MA", "المغرب")], strict=True):
    ax.set_xlim(days[-1], days[0])
    ax.xaxis.set_major_locator(mdates.MonthLocator())
    ax.xaxis.set_major_formatter(ArabicDateFormatter("%B", country))
    ax.set_yticks([])
    ax.spines[["top", "left", "right"]].set_visible(False)
    ax.set_ylabel(mark(name), rotation=0, ha="left", va="center", labelpad=10)
    ax.yaxis.set_label_position("right")
fig.savefig("months.png")
