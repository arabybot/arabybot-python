"""Writes the files that a page shows, in the current folder."""
import os, re, shutil, sys
page = sys.argv[1]
text = open(page, encoding="utf-8").read()
for info, caption, body in re.findall(r"^```(\{[^\n]*)\n(?::language:[^\n]*\n)?:caption: ([^\n]*)\n(.*?)^```", text, re.S | re.M):
    path, _, how = caption.partition(",")
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    if info.startswith("{literalinclude}"):
        shutil.copy(os.path.join(os.path.dirname(page), info.split()[1]), path)
        continue
    with open(path, "a" if how else "w", encoding="utf-8") as f:
        f.write(("\n" if how else "") + body.lstrip("\n"))
