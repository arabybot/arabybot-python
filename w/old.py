import sys, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt, arabic_reshaper
from bidi.algorithm import get_display
v = matplotlib.__version__; t = "مبيعات القاهرة 1,500 جنيه"
def arabic(text):
    if matplotlib.__version_info__ >= (3, 11):
        return text
    import arabic_reshaper
    from bidi.algorithm import get_display
    return get_display(arabic_reshaper.reshape(text))
for n, s in (("plain", t), ("recipe", get_display(arabic_reshaper.reshape(t))), ("both", arabic(t))):
    f = plt.figure(figsize=(4.5, .8)); f.text(.5, .5, s, size=20, ha="center", va="center"); f.savefig(f"/o/s/{v}-{n}.png", dpi=150); plt.close(f)
print(v, "python", sys.version.split()[0])
