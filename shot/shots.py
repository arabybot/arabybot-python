import re, sys
from playwright.sync_api import sync_playwright
O = sys.argv[1]; B = 'http://localhost:8345'
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1.5); g = c.new_page(); g.set_default_timeout(12000)
    def step(name, f):
        try: f(); print('ok', name, g.url)
        except Exception as e: print('FAIL', name, g.url, str(e)[:400]); g.screenshot(path=f'{O}/fail-{name}.png')
    def login():
        g.goto(B + '/control/login'); g.fill('input[name=email]', 'shots@example.org'); g.fill('input[name=password]', 'shots-only-here'); g.click('button[type=submit]'); g.wait_for_load_state()
    def settings():
        g.goto(B + '/control/event/hall/winter/settings/arabybot/'); g.wait_for_timeout(1500); g.screenshot(path=f'{O}/settings.png', full_page=True)
    def save():
        g.click('button.btn-save'); g.wait_for_load_state(); g.wait_for_timeout(800); print('  alerts', [x.inner_text().strip()[:200] for x in g.query_selector_all('.alert')])
    def wrong():
        g.fill('input[name=pretix_arabybot_confirmation_template]', 'ticket_redy'); g.click('button.btn-save'); g.wait_for_load_state(); g.wait_for_timeout(800); g.screenshot(path=f'{O}/mistake.png', full_page=True); print('  alerts', [x.inner_text().strip()[:300] for x in g.query_selector_all('.alert, .has-error')])
    def buy():
        g.goto(B + '/hall/winter/'); g.wait_for_timeout(1000)
        g.locator('input[name^=item_]').first.fill('1') if g.locator('input[name^=item_]').first.get_attribute('type') != 'checkbox' else g.locator('input[name^=item_]').first.check(force=True)
        g.click('button#btn-add-to-cart'); g.wait_for_timeout(4000); g.goto(B + '/hall/winter/checkout/questions/'); g.wait_for_timeout(1500)
        g.fill('input[name=email]', 'mona@example.org'); g.select_option('select[name=phone_0]', '+49'); g.fill('input[name=phone_1]', '30 901820'); g.check('input[name=pretix_arabybot_consent]'); g.screenshot(path=f'{O}/checkout.png', full_page=True)
        g.locator('form button[type=submit].btn-primary').last.click(); g.wait_for_timeout(2500); g.screenshot(path=f'{O}/confirm.png', full_page=True)
        g.locator('form button[type=submit].btn-primary').last.click(); g.wait_for_timeout(5000); print('  after', g.url)
    def history():
        g.goto(B + '/control/event/hall/winter/orders/'); g.wait_for_timeout(800); g.locator('a[href*="/orders/"] strong').first.click(); g.wait_for_timeout(1500); g.screenshot(path=f'{O}/history.png', full_page=True)
    def other(l):
        def f():
            c.add_cookies([{'name': 'pretix_language', 'value': l, 'url': B}]); g.goto(B + f'/control/settings/?x'); g.goto(B + '/hall/winter/locale/set?locale=' + l + '&next=/hall/winter/checkout/questions/'); g.wait_for_timeout(1500); g.screenshot(path=f'{O}/checkout-{l}.png', full_page=True)
        return f
    step('login', login); step('settings', settings); step('save', save); step('wrong', wrong); step('buy', buy); step('history', history)
    def cart2():
        g.goto(B + '/hall/winter/'); g.wait_for_timeout(800); x = g.locator('input[name^=item_]').first
        x.fill('1') if x.get_attribute('type') != 'checkbox' else x.check(force=True)
        g.click('button#btn-add-to-cart'); g.wait_for_timeout(4000)
    step('cart2', cart2); step('ar', other('ar')); step('de', other('de'))
    b.close()
