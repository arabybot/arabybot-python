---
myst:
  html_meta:
    description: Install mpl-arabic with pip. It needs Python 3.11 and Matplotlib 3.11, and hijridate for Hijri dates.
---

# Install

```
pip install mpl-arabic
```

It needs Python 3.11 and Matplotlib 3.11 or newer. Look up your version with:

```
python -c "import matplotlib; print(matplotlib.__version__)"
```

Older versions draw Arabic letters one by one, so there is no point in turning the chart around them. `pip install -U matplotlib`
brings the current one.

## With Hijri dates

```
pip install "mpl-arabic[hijri]"
```

This adds [hijridate](https://pypi.org/project/hijridate/), which has the Umm al-Qura calendar from 1343 to 1500 AH.
