import sys
from playwright.sync_api import sync_playwright

out, *names = sys.argv[1:]
with sync_playwright() as p:
    b = p.chromium.launch()
    for name in names:
        for kind, width in (("wide", 1280), ("phone", 390)):
            page = b.new_page(viewport={"width": width, "height": 900}, color_scheme="light")
            page.goto("http://127.0.0.1:8100/" + name)
            page.wait_for_timeout(300)
            over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            print(name, kind, "overflow", over)
            page.screenshot(path=f"{out}/shot-{name.replace('/', '-')[:-5]}-{kind}.png", full_page=True)
            page.close()
