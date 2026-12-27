---
myst:
  html_meta:
    description: Arabic text comes out backwards in Matplotlib 3.11 because of arabic_reshaper and get_display. Remove both, or keep them for older versions only.
---

# arabic_reshaper and get_display

Most tutorials about Arabic in Matplotlib have this line:

```python
text = get_display(arabic_reshaper.reshape(text))
```

`reshape` replaced each letter with its joined shape and `get_display` reversed the order, because Matplotlib could do neither. Since
version 3.11, released in June 2026, it does both. Text that was reversed beforehand is reversed again:

![Two lines. The first one, plain text, is correct. The second one went through the old recipe and is backwards.](images/old-recipe.png)

The first line is the plain string. The second one went through the old recipe.

## What to do

Remove both calls:

```python
ax.set_title("مبيعات القاهرة 1,500 جنيه")
```

If the same code must also run with an older Matplotlib, decide by the version:

```python
import matplotlib

def arabic(text):
    if matplotlib.__version_info__ >= (3, 11):
        return text
    import arabic_reshaper
    from bidi.algorithm import get_display
    return get_display(arabic_reshaper.reshape(text))
```

Pillow, OpenCV and other libraries have rules of their own. This page is only about Matplotlib.
