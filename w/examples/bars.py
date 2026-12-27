"""Sales in four cities, turned to read from right to left. The numbers are samples."""

import matplotlib.pyplot as plt

from mpl_arabic import rtl

cities = ["القاهرة", "الرياض", "دبي", "عمّان"]
fig, ax = plt.subplots(figsize=(6.4, 3.8), layout="constrained")
bars = ax.bar(cities, [1430, 1250, 980, 610], color="#5b2bcb", label="iPhone 17 متوفر الآن")
ax.bar_label(bars, fmt="{:,.0f}", padding=2)
ax.set_title("المبيعات في أربع مدن", loc="left", fontsize=14)
ax.set_ylabel("ألف جنيه")
ax.spines[["top", "right"]].set_visible(False)
ax.legend(loc="upper right", frameon=False)

rtl(fig)
fig.savefig("bars.png")
