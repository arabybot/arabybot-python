---
myst:
  html_meta:
    description: Use an Arabic font in Matplotlib by file or by name, and list the installed fonts that have Arabic letters.
---

# Fonts

Matplotlib's own font, DejaVu Sans, has Arabic letters, so nothing has to be installed. For another font, give Matplotlib the file:

```python
from matplotlib import font_manager
import matplotlib.pyplot as plt

font_manager.fontManager.addfont("IBMPlexSansArabic-Regular.ttf")
plt.rcParams["font.family"] = "IBM Plex Sans Arabic"
```

If the font has no Latin letters, name a second one. Matplotlib takes each letter from the first font that has it:

```python
plt.rcParams["font.family"] = ["Amiri", "DejaVu Sans"]
```

To see which installed fonts have Arabic letters:

```python
from matplotlib import font_manager, ft2font

for font in sorted(font_manager.fontManager.ttflist, key=lambda font: font.name):
    if 0x0628 in ft2font.FT2Font(font.fname).get_charmap():
        print(font.name)
```
