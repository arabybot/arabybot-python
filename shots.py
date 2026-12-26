import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
CONTRAST = """() => {
  const lum = c => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] };
  const back = e => { while (e) { const b = getComputedStyle(e).backgroundColor; if (!/, 0\\)$|transparent/.test(b)) return b; e = e.parentElement } return 'rgb(255,255,255)' };
  let worst = [99, ''];
  for (const e of document.querySelectorAll('a, p, li, td, th, h1, h2, h3, code, span')) {
    if (!e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
    const a = lum(getComputedStyle(e).color), b = lum(back(e)), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (r < worst[0]) worst = [Math.round(r * 100) / 100, e.tagName + ' ' + e.className + ' ' + e.textContent.trim().slice(0, 40)];
  }
  return worst }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for brand in ('ab', 'ah'):
        pages = sorted(str(f.parent.relative_to(out / 'html')) for f in (out / 'html' / brand).rglob('index.html'))
        for name in pages:
            for kind, width in (('wide', 1280), ('tablet', 768), ('phone', 390)):
                for scheme in ('light', 'dark'):
                    page = b.new_page(viewport={'width': width, 'height': 900}, color_scheme=scheme)
                    errors = []
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    page.on('requestfailed', lambda r: errors.append(r.url))
                    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
                    page.goto('http://127.0.0.1:8100/' + name + '/')
                    page.wait_for_timeout(200)
                    over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                    worst = page.evaluate(CONTRAST)
                    if over > 0 or errors or worst[0] < 4.5:
                        print(name, kind, scheme, 'overflow', over, errors[:3], worst)
                    if name in (brand, brand + '/tutorial', brand + '/howto/before-deploy', brand + '/reference/rules'):
                        page.screenshot(path=f"{out}/shot-{name.replace('/', '-')}-{kind}-{scheme}.png", full_page=kind != 'wide' or name == brand)
                    page.close()
        page = b.new_page()
        page.goto(f'http://127.0.0.1:8100/{brand}/search/?q=' + ('normalize' if brand == 'ab' else 'CNAME'))
        page.wait_for_timeout(1500)
        print(brand, 'search:', page.locator('#search-results li').count(), 'results;', page.title(), '; pages', len(pages))
        page.close()
