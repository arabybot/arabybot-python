"""tidy.py <html folder>: takes out what a website does not need, and says what is left"""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1])
for f in list(root.rglob('*.map')) + list(root.rglob('.buildinfo*')) + list(root.rglob('*.LICENSE.txt')) + list(root.rglob('.doctrees')):
    if f.is_file():
        f.unlink()
for f in list(root.rglob('*.js')) + list(root.rglob('*.css')):
    t = f.read_text(encoding='utf-8')
    new = re.sub(r'\n?(//# sourceMappingURL=\S+|/\*# sourceMappingURL=\S+ ?\*/)', '', t)
    if new != t:
        f.write_text(new, encoding='utf-8')
out = {}
for f in root.rglob('*'):
    if f.is_file():
        out.setdefault((f.relative_to(root).parts[0], f.suffix), []).append(f.stat().st_size)
for (brand, kind), sizes in sorted(out.items()):
    print(brand, kind or '(none)', len(sizes), 'files', sum(sizes) // 1024, 'KB')
for f in root.rglob('*.html'):
    t = f.read_text(encoding='utf-8')
    for u in set(re.findall(r'(?:src|href)="(https?://[^"]+)"', t)):
        if re.search(r'\.(js|css|woff2?|png|svg)(\?|$)', u):
            print('from outside:', f.relative_to(root), u)
