"""Two lines, a note with an arrow and a legend beside the chart: all of them move to the mirrored place."""

import matplotlib.pyplot as plt

from mpl_arabic import rtl

hours = [0, 4, 8, 12, 16, 20, 24]
fig, ax = plt.subplots(figsize=(7.5, 3.6), layout="constrained")
ax.plot(hours, [21, 19, 24, 33, 35, 28, 22], color="#d1495b", label="اليوم")
ax.plot(hours, [18, 17, 21, 27, 29, 24, 19], color="#5b6c8f", linestyle="--", label="أمس")
ax.annotate(
    "الذروة 35 درجة\nفي الرابعة عصرًا", (16, 35), xytext=(30, -4), textcoords="offset points", arrowprops={"arrowstyle": "-"}
)
ax.set_xticks(hours)
ax.set_xlabel("الساعة", loc="right")
ax.set_title("درجات الحرارة في القاهرة", loc="left")
ax.legend(loc="upper left", bbox_to_anchor=(1.01, 1), frameon=False)
ax.spines[["top", "right"]].set_visible(False)

rtl(fig)
fig.savefig("notes.png")
