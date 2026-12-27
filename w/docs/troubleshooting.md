---
myst:
  html_meta:
    description: Backwards Arabic text, empty boxes, English month names or an unturned legend in Matplotlib, and what to do about each.
---

# Troubleshooting

## The Arabic text is backwards

It goes through `get_display` or `arabic_reshaper` on its way. Remove them: [the old recipe](old-recipe.md).

## The letters are not joined

Your Matplotlib is older than 3.11. `python -c "import matplotlib; print(matplotlib.__version__)"` tells.

## Boxes instead of letters

The chosen font has no Arabic letters. The default font, DejaVu Sans, has them. See [fonts](howto/fonts.md).

## The title or the legend was not turned

It was added after `rtl()`. Call `rtl()` last.

## English month names in a pandas chart

pandas writes the dates on its own axes itself. Draw with `x_compat=True`: [pandas and seaborn](howto/pandas-seaborn.md).

## Numbers such as 10³ keep their digits

Labels with powers are drawn by Matplotlib's math engine, which has no Arabic digits. They stay as they are.

## A line with a formula begins on the wrong side

Text with `$…$` in it goes through the math engine, which does not reorder it. Put the formula in a text of its own.
