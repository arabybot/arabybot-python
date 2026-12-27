"""The same kind of chart with Arabic digits, on the axes and in the texts."""

import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter

from mpl_arabic import number, rtl

fig, (money, share) = plt.subplots(1, 2, figsize=(8, 3.6), width_ratios=[3, 2], layout="constrained")
bars = money.barh(["نقدًا", "بطاقة", "محفظة"], [1250.5, 2410, 880], color="#5b2bcb")
money.bar_label(bars, fmt=number, padding=4)
money.margins(x=0.15)
money.set_title("المبيعات في 2026 بالألف")

share.plot([2022, 2023, 2024, 2025, 2026], [0.08, 0.11, 0.19, 0.24, 0.31], marker="o", color="#0b7a75")
share.yaxis.set_major_formatter(PercentFormatter(1))
share.set_xticks([2022, 2024, 2026])
share.set_title("حصة المحفظة")

rtl(fig, digits=True)
fig.savefig("digits.png")
