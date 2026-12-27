"""Runs the examples and keeps their pictures, with the one before `rtl` beside it: python docs/pictures.py"""

import re
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.pyplot as plt

ROOT = Path(__file__).parent.parent
OUT = ROOT / "docs" / "images"


def run(name, code):
    target = OUT / f"{name}.png"
    code, count = re.subn(r'fig\.savefig\("[^"]+"\)', "", code)
    assert count == 1, f"{name}: one savefig expected"
    scope = {"__name__": name}
    exec(compile(code, name, "exec"), scope)
    scope["fig"].savefig(target, dpi=160, metadata={"Software": None})
    plt.close("all")


def main():
    OUT.mkdir(exist_ok=True)
    for script in sorted((ROOT / "examples").glob("*.py")):
        code = script.read_text(encoding="utf-8")
        run(script.stem, code)
        before, count = re.subn(r"(?m)^rtl\(.*\)$", "", code)
        if count:
            run(script.stem + "-before", before)
    old = OUT / "old-recipe.png"
    try:
        import arabic_reshaper
        from bidi.algorithm import get_display
    except ImportError:
        return
    text = "مبيعات القاهرة 1,500 جنيه"
    fig, ax = plt.subplots(figsize=(6.4, 1.5))
    ax.axis("off")
    ax.text(0.5, 0.75, text, size=22, ha="center", va="center")
    ax.text(0.5, 0.2, get_display(arabic_reshaper.reshape(text)), size=22, ha="center", va="center", color="#b3261e")
    fig.savefig(old, dpi=160, metadata={"Software": None})


if __name__ == "__main__":
    sys.exit(main())
