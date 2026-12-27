import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

cities = ["القاهرة", "الرياض", "دبي", "عمّان"]
sales = [1430, 1250, 980, 610]

def before():
    fig, ax = plt.subplots(figsize=(6.4, 4), layout="constrained")
    ax.bar(cities, sales, color="#5b2bcb", label="المبيعات")
    ax.set_title("مبيعات ديسمبر", loc="left")
    ax.set_ylabel("ألف جنيه")
    ax.legend()
    fig.savefig("/o/s/g-before.png", dpi=150)
def after():
    fig, ax = plt.subplots(figsize=(6.4, 4), layout="constrained")
    ax.bar(cities, sales, color="#5b2bcb", label="المبيعات")
    ax.set_title("مبيعات ديسمبر", loc="right")
    ax.set_ylabel("ألف جنيه")

    ax.invert_xaxis()                       # القاهرة أولًا من اليمين
    ax.yaxis.tick_right()                   # المحور الرأسي على اليمين
    ax.yaxis.set_label_position("right")
    ax.legend(markerfirst=False, alignment="right")
    fig.savefig("sales.png", dpi=150)
    fig.savefig("/o/s/g-after.png", dpi=150)
def mixed():
    f = plt.figure(figsize=(6, 1.5))
    f.text(.95, .72, "iPhone 17 متوفر الآن بخصم 20%", size=17, ha="right", va="center")
    f.text(.95, .28, "\u200fiPhone 17 متوفر الآن بخصم 20%", size=17, ha="right", va="center"); f.savefig("/o/s/g-mixed.png", dpi=150)
def digits():
    from matplotlib.ticker import FuncFormatter

    to_arabic = str.maketrans("0123456789,.", "٠١٢٣٤٥٦٧٨٩٬٫")

    def arabic_number(value, position=None):
        return f"{value:,g}".translate(to_arabic)

    fig, ax = plt.subplots(figsize=(6.4, 4), layout="constrained")
    bars = ax.bar(cities, sales, color="#0b7a75")
    ax.yaxis.set_major_formatter(FuncFormatter(arabic_number))
    ax.bar_label(bars, fmt=arabic_number)
    ax.invert_xaxis(); ax.yaxis.tick_right(); fig.savefig("/o/s/g-digits.png", dpi=150)
    print([arabic_number(x) for x in (0, 1250.5, 1500, 1234567, 0.25)])
def months():
    import datetime
    from matplotlib.dates import MonthLocator, num2date
    from matplotlib.ticker import FuncFormatter

    MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
              "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]

    fig, ax = plt.subplots(figsize=(6.4, 3), layout="constrained")
    ax.plot([datetime.date(2026, m, 1) for m in range(1, 13)], [3, 4, 6, 5, 7, 8, 8, 9, 7, 9, 11, 12], color="#d1495b")
    ax.xaxis.set_major_locator(MonthLocator(interval=2))
    ax.xaxis.set_major_formatter(FuncFormatter(lambda x, pos: MONTHS[num2date(x).month - 1]))
    ax.invert_xaxis(); ax.yaxis.tick_right(); fig.savefig("/o/s/g-months.png", dpi=150)
def font():
    from matplotlib import font_manager

    font_manager.fontManager.addfont("IBMPlexSansArabic-Regular.ttf")
    plt.rcParams["font.family"] = ["IBM Plex Sans Arabic", "DejaVu Sans"]
    fig, ax = plt.subplots(figsize=(6.4, 4), layout="constrained"); ax.bar(cities, sales); ax.set_title("مبيعات ديسمبر"); fig.savefig("/o/s/g-font.png", dpi=150)
import warnings; warnings.simplefilter("error")
for f in (before, after, mixed, digits, months, font): f(); print(f.__name__, "ok")
