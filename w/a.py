import warnings, datetime, sys
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt, matplotlib.dates as md, numpy as np
from matplotlib import font_manager as fm
from mpl_arabic import *
from mpl_arabic.text import MONTHS
print("mpl", matplotlib.__version__, sys.version.split()[0])
def save(f, n):
    with warnings.catch_warnings(record=True) as w:
        warnings.simplefilter("always")
        for e in ("png", "svg", "pdf"): f.savefig(f"/o/s/{n}.{e}", dpi=80)
        print(n, sorted({str(x.message)[:140] for x in w}))
    plt.close(f)
# 1 before and after
def draw():
    f, ax = plt.subplots(1, 2, figsize=(11, 4.2), layout="constrained", width_ratios=[3, 2])
    b = ax[0].bar(["القاهرة", "الرياض", "دبي", "عمّان"], [1250, 980.5, 1430, 610], label="iPhone 17 متوفر الآن")
    ax[0].bar_label(b, fmt=number if DIG else "{:,.1f}"); ax[0].set_title("مبيعات 2026: iPhone في أربع مدن"); ax[0].set_ylabel("ألف جنيه"); ax[0].legend(title="المنتج"); ax[0].spines[["top", "right"]].set_visible(False)
    d = [datetime.date(2026, 1, 1) + datetime.timedelta(days=7 * i) for i in range(52)]
    ax[1].plot(d, np.cumsum(np.sin(np.arange(52))) - 3, label="الربح"); ax[1].plot(d, np.cos(np.arange(52) / 5), label="الخسارة"); ax[1].legend(ncols=2); ax[1].set_title("الربح والخسارة\nخلال السنة", loc="left"); ax[1].annotate("KPI أعلى قيمة\nفي مارس", (d[10], 0))
    f.suptitle("2026: تقرير KPI السنوي"); return f
DIG = False; save(draw(), "before")
f = draw(); rtl(f); rtl(f); save(f, "after")
DIG = True; f = draw(); rtl(f, digits=True, country="IQ"); save(f, "arab-digits")
f = draw(); rtl(f, x=False, columns=False); save(f, "keepx")
# 2 hijri
f, ax = plt.subplots(3, 1, figsize=(10, 6), layout="constrained")
d = [datetime.datetime(2025, 12, 1) + datetime.timedelta(days=i) for i in range(420)]
for a in ax: a.plot(d, np.sin(np.arange(420) / 20))
ax[0].xaxis.set_major_locator(HijriLocator()); ax[0].xaxis.set_major_formatter(HijriDateFormatter("%B\n%Y"))
ax[1].xaxis.set_major_locator(HijriLocator(bymonth=9)); ax[1].xaxis.set_major_formatter(HijriDateFormatter(digits=True)); ax[1].set_title("رمضان")
ax[2].xaxis.set_major_locator(HijriLocator(interval=3)); ax[2].xaxis.set_major_formatter(HijriDateFormatter("%-d %B"))
print("hijri ticks", [md.num2date(t).date().isoformat() for t in ax[0].get_xticks()][:4], [md.num2date(t).date().isoformat() for t in ax[1].get_xticks()]); save(f, "hijri")
# 3 the old recipe
import arabic_reshaper; from bidi.algorithm import get_display
t = "مبيعات القاهرة 1,500 جنيه"; f, ax = plt.subplots(figsize=(7, 2)); ax.axis("off"); ax.text(0, .7, t, size=22); ax.text(0, .2, get_display(arabic_reshaper.reshape(t)), size=22); save(f, "old")
# 4 minus, marks and other fonts
fm.fontManager.addfont("/w/IBMPlexSansArabic-Regular.ttf")
for fam in ("DejaVu Sans", "IBM Plex Sans Arabic"):
    plt.rcParams["font.family"] = fam; f, ax = plt.subplots(figsize=(7, 3)); ax.set_xlim(-1.5, 1.5); ax.plot([-1, 1], [-2000, 3000]); ax.xaxis.set_major_formatter(ArabicFormatter()); ax.set_yscale("symlog"); ax.text(-1, 0, mark("iPhone 17 متوفر -5.5%")); ax.text(-1, 100, digits("بين 5-10 أيام، -5 درجات، 1,250,000.75، 20%، 27/12/2026")); rtl(ax, digits=True); save(f, "font-" + fam.split()[0])
# 5 CLDR
from babel import Locale
for c, n in MONTHS.items():
    for ctx in ("format", "stand-alone"):
        k = Locale.parse("ar_" + c).months[ctx]["wide"]; k = [k[i] for i in range(1, 13)]
        if k != list(n): print("CLDR", c, ctx, [(a, b) for a, b in zip(k, n) if a != b])
print("weekdays", [Locale.parse("ar_EG").days["format"]["wide"][i] for i in (6, 0, 1, 2, 3, 4, 5)] == WEEKDAYS); print(Locale.parse("ar_SA@calendar=islamic").months["format"]["wide"][1])
