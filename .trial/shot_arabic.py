import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={"width": 1100, "height": 560}, device_scale_factor=2, color_scheme="light")
    page.goto("http://127.0.0.1:8000/admin/")
    page.fill("#id_username", "mona")
    page.fill("#id_password", "trial-only")
    page.click("[type=submit]")
    page.goto("http://127.0.0.1:8000/admin/people/person/")
    page.fill("#searchbar", "على احمد")
    page.press("#searchbar", "Enter")
    page.wait_for_selector("#result_list")
    page.screenshot(path=sys.argv[1])
    rows = page.locator("#result_list tbody tr").count()
    print(rows, "rows")
    assert rows == 3
