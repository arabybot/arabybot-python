import os
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    page = p.chromium.launch().new_page(viewport={"width": 1240, "height": 480}, device_scale_factor=2, color_scheme="light")
    page.goto("http://127.0.0.1:8000/admin/")
    page.fill("#id_username", "mona"); page.fill("#id_password", "trial-only"); page.click("[type=submit]")
    page.goto("http://127.0.0.1:8000/admin/shops/shopdomain/")
    page.wait_for_selector("#result_list")
    page.screenshot(path=os.environ["OUT"] + "/files/admin.png")
    assert page.locator("#result_list tbody tr").count() == 3
    page.locator("#result_list tbody th a").first.click()
    page.wait_for_selector("table")
    page.screenshot(path=os.environ["OUT"] + "/shot-domain.png", full_page=True)
