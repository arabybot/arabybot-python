"""Orders per day with Ramadan marked, on an axis of Hijri months. The numbers are samples."""

import datetime

import matplotlib.pyplot as plt
import numpy as np
from matplotlib.dates import num2date

from mpl_arabic import HijriDateFormatter, HijriLocator, rtl

days = [datetime.date(2025, 12, 21) + datetime.timedelta(days=day) for day in range(150)]
noise = np.random.default_rng(4).normal(0, 9, len(days))
orders = 150 + np.arange(len(days)) * 0.35 + noise
in_ramadan = np.array([datetime.date(2026, 2, 18) <= day < datetime.date(2026, 3, 20) for day in days])
orders = orders + in_ramadan * 55

fig, ax = plt.subplots(figsize=(8, 3.6), layout="constrained")
ax.plot(days, orders, color="#0b7a75", linewidth=1.6)
ax.set_xlim(days[0], days[-1])
ax.xaxis.set_major_locator(HijriLocator())
ax.xaxis.set_major_formatter(HijriDateFormatter("%-d %B\n%Y"))

first = HijriLocator(bymonth=9).tick_values(*ax.get_xlim())[0]
after = HijriLocator(bymonth=10).tick_values(*ax.get_xlim())[0]
ax.axvspan(num2date(first), num2date(after), color="#f2c14e", alpha=0.35, linewidth=0)
ax.annotate("رمضان", ((first + after) / 2, 1), xycoords=("data", "axes fraction"), xytext=(0, -16),
            textcoords="offset points", ha="center")  # fmt: skip
ax.set_ylim(0, 310)
ax.set_title("الطلبات في اليوم", loc="left")
ax.spines[["top", "right"]].set_visible(False)

rtl(fig)
fig.savefig("ramadan.png")
