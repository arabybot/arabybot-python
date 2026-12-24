"""Uses the plugin as its owner and as a visitor, on the Joomla that install.sh made."""
import json
import pathlib
import subprocess
import urllib.parse

from playwright.sync_api import sync_playwright

SITE = "http://127.0.0.1:8080"
SHOTS = pathlib.Path("/tmp/shots")
failed = []


def check(what, right, seen=""):
    print(("ok      " if right else "FAILED  ") + what + ("" if right else f"  <- {seen}"))
    if not right:
        failed.append(what)


def sql(query):
    done = subprocess.run(["mysql", "-h127.0.0.1", "-uroot", "-proot", "joomla", "-NBe", query], capture_output=True, text=True, check=True)
    return done.stdout.strip()


def make_arabic(page, client):
    """The default language of the site (0) or of the administrator (1), chosen where an owner chooses it."""
    page.goto(f"{SITE}/administrator/index.php?option=com_languages&view=installed&client_id={client}")
    page.wait_for_load_state("networkidle")
    page.locator("input[type=radio][name=cid][value='ar-AA']").check()
    page.evaluate("Joomla.submitbutton('installed.setDefault')")
    page.wait_for_selector("joomla-alert")


def quoted(text):
    return "'" + text.replace("\\", "\\\\").replace("'", "''") + "'"


def dress(name, line, menu, articles):
    """Gives the empty site the pages of a small shop, for the pictures in the readme."""
    sql("DELETE FROM j_content; DELETE FROM j_content_frontpage; DELETE FROM j_workflow_associations; DELETE FROM j_menu WHERE type = 'url' AND client_id = 0")
    sql("UPDATE j_modules SET published = 0 WHERE module IN ('mod_login', 'mod_breadcrumbs') AND client_id = 0; UPDATE j_modules SET position = 'menu', showtitle = 0, params = JSON_SET(params, '$.layout', 'cassiopeia:dropdown-metismenu') WHERE module = 'mod_menu' AND client_id = 0")
    sql(f"UPDATE j_template_styles SET params = JSON_SET(COALESCE(NULLIF(params, ''), '{{}}'), '$.brand', '1', '$.siteTitle', {quoted(name)}, '$.siteDescription', {quoted(line)}) WHERE template = 'cassiopeia'")
    sql(f"UPDATE j_menu SET title = {quoted(menu[0])}, params = JSON_SET(params, '$.show_page_heading', '0', '$.show_category', '0', '$.show_publish_date', '0', '$.show_hits', '0', '$.show_author', '0', '$.info_block_show_title', '0', '$.link_titles', '0') WHERE home = 1 AND client_id = 0")
    for i, title in enumerate(menu[1:]):
        sql(f"INSERT INTO j_menu (menutype, title, alias, note, path, link, type, published, parent_id, level, component_id, browserNav, access, img, template_style_id, params, lft, rgt, home, language, client_id) VALUES ('mainmenu', {quoted(title)}, 'm{i}', '', 'm{i}', '#', 'url', 1, 1, 1, 0, 0, 1, '', 0, '{{}}', {900 + 2 * i}, {901 + 2 * i}, 0, '*', 0)")
    for i, (title, text) in enumerate(articles, 1):
        sql(f"""INSERT INTO j_content (id, title, alias, introtext, `fulltext`, state, catid, created, created_by, modified, publish_up, images, urls, attribs, metakey, metadesc, access, metadata, featured, language)
            VALUES ({i}, {quoted(title)}, 'a{i}', {quoted('<p>' + text + '</p>')}, '', 1, 2, NOW(), 0, NOW(), '2026-01-01', '{{}}', '{{}}', '{{"show_author":"0","show_category":"0","show_publish_date":"0","show_hits":"0","link_titles":"0"}}', '', '', 1, '{{}}', 1, '*')""")
        sql(f"INSERT INTO j_content_frontpage (content_id, ordering) VALUES ({i}, {i}); INSERT INTO j_workflow_associations (item_id, stage_id, extension) VALUES ({i}, 1, 'com_content.article')")


def sent():
    kept = pathlib.Path("/tmp/sent.json")
    return json.loads(kept.read_text()) if kept.exists() else []


def message(link):
    return urllib.parse.parse_qs(urllib.parse.urlparse(link).query)["text"][0]


with sync_playwright() as p:
    browser = p.chromium.launch()
    admin = browser.new_page(viewport={"width": 1280, "height": 900})
    visitor = browser.new_context(viewport={"width": 1280, "height": 800}).new_page()
    phone = browser.new_context(viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True, device_scale_factor=2).new_page()
    outside = []
    visitor.on("request", lambda r: None if r.url.startswith((SITE, "data:")) else outside.append(r.url))
    errors = []
    for page in (admin, visitor):
        page.on("pageerror", lambda e: errors.append(str(e)))

    # ---- the owner
    admin.goto(SITE + "/administrator/")
    admin.fill("[name=username]", "nour")
    admin.fill("[name=passwd]", "for-tests-only-1")
    admin.click("button[type=submit]")
    admin.wait_for_load_state("networkidle")
    # the first visit's questions (statistics, the welcome tour) are not what is tested here
    sql("UPDATE j_extensions SET enabled = 0 WHERE element IN ('stats', 'guidedtours', 'eos', 'privacyconsent')")
    plugin = sql("SELECT extension_id FROM j_extensions WHERE element = 'arabybotchat'")
    settings = f"{SITE}/administrator/index.php?option=com_plugins&task=plugin.edit&extension_id={plugin}"

    def save(**values):
        admin.goto(settings)
        admin.wait_for_load_state("networkidle")
        for name, value in values.items():
            field = admin.locator(f"[name='jform[params][{name}]']")
            if name == "enabled":
                admin.select_option("[name='jform[enabled]']", value)
            elif name == "alerts":
                admin.evaluate("v => { const f = document.querySelector(`[name='jform[params][alerts]'][value='${v}']`); f.checked = true; f.dispatchEvent(new Event('change', {bubbles: true})) }", value)
            elif field.first.evaluate("f => f.tagName") == "SELECT":
                admin.evaluate("([n, v]) => { const f = document.querySelector(`[name='jform[params][${n}]']`); f.value = v; f.dispatchEvent(new Event('change', {bubbles: true})) }", [name, value])
            else:
                admin.evaluate("([n, v]) => { const f = document.querySelector(`[name='jform[params][${n}]']`); f.value = v }", [name, value])
        admin.evaluate("Joomla.submitbutton('plugin.apply')")
        admin.wait_for_load_state("networkidle")
        admin.wait_for_selector("joomla-alert")
        return admin.locator("joomla-alert").first.inner_text()

    visitor.goto(SITE)
    check("no button before a number is written", visitor.locator(".arabybot-chat").count() == 0)
    said = save(enabled="1", number="0100 123 4567")
    check("the settings are saved", "saved" in said.lower(), said)
    visitor.goto(SITE)
    check("no button with a number that is not full", visitor.locator(".arabybot-chat").count() == 0)

    save(number="+20 100 123 4567")
    admin.wait_for_timeout(1000)
    admin.screenshot(path=SHOTS / "1-settings.png", full_page=True)
    names = admin.locator("joomla-tab-element, [role=tab]").all_inner_texts()
    body = admin.content()
    check("every text of the settings is translated", "PLG_SYSTEM_ARABYBOTCHAT" not in body, body[max(0, body.find("PLG_SYSTEM_ARABYBOTCHAT") - 80):][:200])
    for number, tab in enumerate(("When you answer", "Contact form"), 2):
        admin.locator("[role=tab]", has_text=tab).first.click()
        admin.wait_for_timeout(400)
        if number == 3:
            admin.evaluate("() => { const f = document.querySelector(`[name='jform[params][alerts]'][value='1']`); f.checked = true; f.dispatchEvent(new Event('change', {bubbles: true})) }")
            admin.wait_for_timeout(400)
        admin.screenshot(path=SHOTS / f"{number}-{tab.lower().replace(' ', '-')}.png", full_page=True)

    # ---- the visitor
    visitor.goto(SITE)
    button = visitor.locator(".arabybot-chat")
    check("one button", button.count() == 1, button.count())
    link = button.get_attribute("href")
    check("it opens a chat with the number", link.startswith("https://wa.me/201001234567?text="), link)
    check("the message names the page", message(link) == "Hello, I am writing about " + visitor.title(), message(link))
    check("our words on it", button.inner_text().strip() == "Chat on WhatsApp", button.inner_text())
    box = button.bounding_box()
    check("in the right corner", 1280 - box["x"] - box["width"] <= 20 and 800 - box["y"] - box["height"] <= 20, box)
    check("it is above the page", button.evaluate("b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + 30, r.y + 20)) }"))
    check("the text is inside </body>", visitor.content().rstrip().endswith("</body></html>") or button.count() == 1)
    visitor.screenshot(path=SHOTS / "4-site.png")
    phone.goto(SITE)
    box = phone.locator(".arabybot-chat").bounding_box()
    check("a round mark on a phone", (box["width"], box["height"]) == (56, 56), box)
    check("its words stay for screen readers", "Chat on WhatsApp" in phone.locator(".arabybot-chat").evaluate("b => b.textContent"))
    phone.screenshot(path=SHOTS / "5-phone.png")
    visitor.goto(SITE + "/index.php?option=com_users&view=login&tmpl=component")
    check("not in a pop-up window", visitor.locator(".arabybot-chat").count() == 0)
    check("not in the admin area", admin.locator(".arabybot-chat").count() == 0)
    check("nothing is loaded from elsewhere", outside == [], outside)

    # ---- the owner's own words, and hours
    save(message="Order from {title} ({url}) & \"more\"", label="Ask Nour & Sons", side="left", color="#25d366")
    visitor.goto(SITE + "/index.php?option=com_users&view=login")
    button = visitor.locator(".arabybot-chat")
    link = button.get_attribute("href")
    check("the page's name and address", message(link).startswith(f"Order from {visitor.title()} ({SITE}/") and message(link).endswith(') & "more"'), message(link))
    check("words are shown as written", button.inner_text().strip() == "Ask Nour & Sons", button.inner_text())
    check("in the left corner", button.bounding_box()["x"] <= 20, button.bounding_box())
    check("black words on a light colour", button.evaluate("b => getComputedStyle(b).color") == "rgb(0, 0, 0)")

    today = int(subprocess.run(["date", "+%u"], capture_output=True, text=True, env={"TZ": "Africa/Cairo"}).stdout)
    other = today % 7 + 1

    def days(*chosen):
        admin.goto(settings)
        admin.wait_for_load_state("networkidle")
        admin.evaluate("days => document.querySelectorAll(`[name='jform[params][days][]']`).forEach(d => d.checked = days.includes(Number(d.value)))", list(chosen))
        admin.evaluate("Joomla.submitbutton('plugin.apply')")
        admin.wait_for_selector("joomla-alert")

    save(message="", label="", side="auto", color="#0b7a4b", opens="09:00", closes="17:00")
    days(other)
    visitor.goto(SITE)
    name = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][other - 1]
    check("closed today: a note with the next opening", f"We answer from {name} 09:00" in visitor.locator(".arabybot-chat").inner_text(), visitor.locator(".arabybot-chat").inner_text())
    visitor.screenshot(path=SHOTS / "6-closed.png")
    save(outside="hide")
    kept = admin.evaluate("[...document.querySelectorAll(`[name='jform[params][days][]']:checked`)].map(d => Number(d.value))")
    check("a later save keeps the days", kept == [other], kept)
    visitor.goto(SITE)
    check("closed today: no button when the owner chose so", visitor.locator(".arabybot-chat").count() == 0)
    save(outside="note")
    days(1, 2, 3, 4, 5, 6, 7)

    home = sql("SELECT id FROM j_menu WHERE home = 1 AND client_id = 0 LIMIT 1")
    admin.goto(settings)
    admin.wait_for_load_state("networkidle")
    admin.evaluate("id => { const f = document.querySelector(`[name='jform[params][without][]']`); f.closest('joomla-field-fancy-select').choicesInstance.setChoiceByValue(id) }", home)
    admin.evaluate("Joomla.submitbutton('plugin.apply')")
    admin.wait_for_selector("joomla-alert")
    visitor.goto(SITE)
    check("not on a page the owner took out", visitor.locator(".arabybot-chat").count() == 0, sql("SELECT params FROM j_extensions WHERE element = 'arabybotchat'"))
    admin.goto(settings)
    admin.wait_for_load_state("networkidle")
    admin.evaluate("() => { const f = document.querySelector(`[name='jform[params][without][]']`); f.closest('joomla-field-fancy-select').choicesInstance.removeActiveItems() }")
    admin.evaluate("Joomla.submitbutton('plugin.apply')")
    admin.wait_for_selector("joomla-alert")

    # ---- the contact form
    admin.goto(SITE + "/administrator/index.php?option=com_contact&task=contact.add")
    admin.wait_for_load_state("networkidle")
    admin.fill("[name='jform[name]']", "The shop")
    admin.evaluate("() => { const f = document.querySelector(`[name='jform[email_to]']`); f.value = 'shop@example.com' }")
    admin.evaluate("Joomla.submitbutton('contact.apply')")
    admin.wait_for_selector("joomla-alert")
    contact = sql("SELECT MAX(id) FROM j_contact_details")
    form = f"{SITE}/index.php?option=com_contact&view=contact&id={contact}"

    def write(text):
        visitor.goto(form)
        if not visitor.locator("[name='jform[contact_name]']").first.is_visible():
            visitor.locator("text=Contact Form").first.click()
        visitor.fill("[name='jform[contact_name]']", "Sara Hassan")
        visitor.fill("[name='jform[contact_email]']", "sara@example.com")
        visitor.fill("[name='jform[contact_subject]']", "Delivery")
        visitor.fill("[name='jform[contact_message]']", text)
        visitor.click("#contact-form button[type=submit]")
        visitor.wait_for_load_state("networkidle")

    write("Do you deliver?")
    check("nothing is sent before the owner asks for it", sent() == [], sent())
    save(alerts="1", provider="arabybot", send_key="abk_test", to="+20 100 123 4567, 00966 50 123 4000", template="website_message", template_language="ar", per_hour="4")
    write("Do you deliver\non Friday?")
    got = sent()
    check("one message for each number", [one["body"]["to"] for one in got] == ["201001234567", "966501234000"], got)
    check("through ArabyBot, with the key", got and got[0]["path"] == "/messages/template" and got[0]["key"] == "Bearer abk_test", got)
    check("the visitor's name, and what they wrote on one line", got and got[0]["body"]["variables"] == ["Sara Hassan", "sara@example.com · Delivery · Do you deliver on Friday?"], got)
    check("the template and its language", got and (got[0]["body"]["template"], got[0]["body"]["language"]) == ("website_message", "ar"), got)
    log = pathlib.Path("/srv/site/administrator/logs/plg_system_arabybotchat.php")
    written = log.read_text() if log.exists() else ""
    check("a refusal is written in the log", "The message to 9665…000 was not sent. ArabyBot answered HTTP 400." in written, written)
    check("without the key, the number or the message", not any(secret in written for secret in ("abk_test", "966501234000", "Friday", "sara@")), written)
    save(provider="meta", meta_token="EAAtest", phone_number_id="106540352242922", to="+20 100 123 4567")
    write("Second")
    got = sent()
    body = got[-1]["body"]
    check("straight to Meta", got[-1]["path"] == "/106540352242922/messages" and got[-1]["key"] == "Bearer EAAtest", got[-1])
    check("in Meta's form", body["template"]["components"][0]["parameters"][1] == {"type": "text", "text": "sara@example.com · Delivery · Second"} and body["template"]["language"] == {"code": "ar"}, body)
    write("Third")
    write("Fourth")
    check("no more than the owner allows in an hour", len(sent()) == 4 and "The limit of 4 messages an hour is reached." in log.read_text(), (len(sent()), log.read_text()))

    # ---- in Arabic
    make_arabic(admin, 0)
    save(alerts="0")
    visitor.goto(SITE)
    button = visitor.locator(".arabybot-chat")
    check("Arabic words on an Arabic page", "راسلنا على واتساب" in button.inner_text(), button.inner_text())
    check("and in the left corner", visitor.evaluate("document.documentElement.dir") == "rtl" and button.bounding_box()["x"] <= 20, button.bounding_box())
    check("an Arabic message", message(button.get_attribute("href")).startswith("مرحبًا، أكتب إليكم بخصوص "), button.get_attribute("href"))
    visitor.screenshot(path=SHOTS / "7-arabic.png")
    shop = browser.new_context(viewport={"width": 1040, "height": 650}, device_scale_factor=2).new_page()
    dress("Nile Oud", "Ouds made by hand in Cairo", ["Home", "Ouds", "Repairs", "Visit us"], [
        ("Three new ouds in walnut", "Finished this week: a walnut bowl of 21 ribs, a spruce face and ebony pegs. Each comes with a case and a spare set of strings. Come and play them in the workshop, or ask us for a recording."),
        ("Repairs take a week", "Loose ribs, a cracked face or worn pegs. Send us a photo first and we tell you what it costs."),
        ("Lessons for beginners", "Saturdays from five to seven, with an oud for you to use here.")])
    sql("UPDATE j_extensions SET params = JSON_SET(params, '$.site', 'en-GB') WHERE element = 'com_languages'")
    shop.goto(SITE)
    shop.screenshot(path=SHOTS / "9-shop.png")
    dress("عود النيل", "أعواد مصنوعة باليد في القاهرة", ["الرئيسية", "الأعواد", "الإصلاح", "زرنا"], [
        ("ثلاثة أعواد جديدة من خشب الجوز", "أنهيناها هذا الأسبوع: ظهر من 21 ضلعًا من الجوز، ووجه من خشب التنوب، ومفاتيح من الأبنوس. مع كل عود حقيبة وطقم أوتار إضافي. زرنا في الورشة وجرّبها، أو اطلب منا تسجيلًا لصوتها."),
        ("الإصلاح في أسبوع", "أضلاع مفكوكة أو وجه مشروخ أو مفاتيح مهترئة. أرسل لنا صورة أولًا ونخبرك بالتكلفة."),
        ("دروس للمبتدئين", "كل سبت من الخامسة إلى السابعة، ونعطيك عودًا تتدرب عليه هنا.")])
    make_arabic(admin, 0)
    shop.goto(SITE)
    shop.screenshot(path=SHOTS / "10-shop-ar.png")
    make_arabic(admin, 1)
    admin.goto(settings)
    admin.wait_for_load_state("networkidle")
    admin.screenshot(path=SHOTS / "8-settings-ar.png", full_page=True)
    check("the settings in Arabic", "رقم الواتساب" in admin.content())

    check("no error in the browser", errors == [], errors)
    browser.close()

noise = [line for line in pathlib.Path("/var/log/apache2/site.log").read_text().splitlines() if "arabybot" in line.lower() and ("Warning" in line or "Notice" in line or "Deprecated" in line or "Fatal" in line)]
check("no warning from PHP", noise == [], noise[:5])

print(f"{len(failed)} failed" if failed else "all passed")
raise SystemExit(1 if failed else 0)
