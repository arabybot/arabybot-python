import re
from decimal import Decimal

import pytest
from django_scopes import scopes_disabled
from pretix.base.models import Item, Order, Quota

from pretix_arabybot import messages

URL = "/control/event/dummy/winter/settings/arabybot/"


def values(**changes):
    data = {
        "pretix_arabybot_key": "abk_new",
        "pretix_arabybot_sender": "",
        "pretix_arabybot_consent_text_0": "WhatsApp, please",
        "pretix_arabybot_reminder_hours": "48",
        "pretix_arabybot_confirmation_template": "ticket_ready",
        "pretix_arabybot_confirmation_language": "",
        "pretix_arabybot_confirmation_variables": "{event}\r\n{url}",
        "pretix_arabybot_reminder_template": "",
        "pretix_arabybot_reminder_language": "",
        "pretix_arabybot_reminder_variables": "{name}",
    }
    prefix = "pretix_arabybot_"
    return data | {prefix + name: value for name, value in changes.items()}


def fresh(event):
    event.settings.flush()
    return event.settings


@pytest.mark.django_db
def test_only_for_people_who_may_change_the_event(event, client, user):
    assert client.get(URL).status_code == 302
    client.login(email="dummy@dummy.test", password="dummy")
    assert client.get(URL).status_code in (403, 404)
    assert client.post(URL, values()).status_code in (403, 404)
    assert fresh(event).pretix_arabybot_key == "abk_test"


@pytest.mark.django_db
def test_the_page_never_shows_the_key(staff):
    page = staff.get(URL).content.decode()
    assert "abk_test" not in page
    assert "ticket_ready" in page and "{start}" in page
    assert "does not ask for a phone number" not in page


@pytest.mark.django_db
def test_a_hint_when_no_phone_number_is_asked(event, staff):
    event.settings.order_phone_asked = False
    assert "does not ask for a phone number" in staff.get(URL).content.decode()


@pytest.mark.django_db
def test_saving(event, staff, api):
    reply = staff.post(URL, values(sender="+20 100 123 4567"), follow=True)
    assert "Your changes have been saved." in reply.content.decode()
    settings = fresh(event)
    assert settings.pretix_arabybot_key == "abk_new"
    assert settings.pretix_arabybot_sender == "201001234567"
    assert settings.get(messages.REMINDER_HOURS, as_type=int) == 48
    assert "from=201001234567" in api.asked[-1][1]
    with scopes_disabled():
        entries = [entry.data for entry in event.all_logentries()]
    assert entries
    assert not [data for data in entries if "abk_" in data]

    # The page sends the stars back when the key is not touched
    staff.post(URL, values(key="*****", reminder_hours="12"))
    settings = fresh(event)
    assert settings.pretix_arabybot_key == "abk_new"
    assert settings.get(messages.REMINDER_HOURS, as_type=int) == 12
    assert api.asked[-1][2]["Authorization"] == "Bearer abk_new"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("changes", "error"),
    [
        ({"confirmation_template": "no_such"}, "no template with this name"),
        ({"confirmation_template": "waiting"}, "has not approved"),
        ({"confirmation_template": "with_button"}, "in a button"),
        ({"confirmation_template": "two_languages"}, "please choose one: ar, en"),
        ({"confirmation_template": "two_languages", "confirmation_language": "fr"}, "does not exist in this language"),
        ({"confirmation_variables": "{name}"}, "needs 2 values, here are 1"),
        ({"confirmation_variables": "{colour}\n{url}"}, "Invalid placeholder: {colour}"),
        ({"reminder_template": "see_you_soon"}, "needs 3 values, here are 1"),
        ({"reminder_hours": "0"}, "greater than or equal to 1"),
    ],
)
def test_mistakes_are_found_at_once(event, staff, changes, error):
    page = staff.post(URL, values(**changes)).content.decode()
    assert error in page.replace("&#x27;", "'")
    assert fresh(event).pretix_arabybot_key == "abk_test"


@pytest.mark.django_db
def test_right_with_a_language(event, staff):
    staff.post(
        URL,
        values(
            confirmation_template="two_languages",
            confirmation_language="ar",
            confirmation_variables="{event}\n{start}\n{url}",
        ),
    )
    assert fresh(event).pretix_arabybot_confirmation_language == "ar"


@pytest.mark.django_db
def test_a_wrong_key(event, staff, api):
    api.answers = [
        (401, {"success": False, "error_code": "INVALID_KEY", "message_en": "The key is wrong or was revoked."})
    ]
    assert "The key is wrong or was revoked." in staff.post(URL, values()).content.decode()
    assert fresh(event).pretix_arabybot_key == "abk_test"


@pytest.mark.django_db
def test_saved_with_a_warning_when_arabybot_is_away(event, staff, api):
    api.answers = [(503, {"success": False, "message_en": "x"})] * 3
    page = staff.post(URL, values(), follow=True).content.decode()
    alerts = re.findall(r'(?s)<div class="alert[^>]*>(.*?)</div>', page)
    assert [text for text in alerts if "the templates were not checked" in text], alerts
    assert fresh(event).pretix_arabybot_key == "abk_new"


@pytest.mark.django_db
def test_a_whole_checkout(event, item, client, api, django_capture_on_commit_callbacks):
    """From the cart to the message: a free ticket is paid the moment it is ordered."""
    with scopes_disabled():
        Item.objects.filter(pk=item.pk).update(default_price=Decimal("0.00"))
        quota = Quota.objects.create(event=event, name="Tickets", size=5)
        quota.items.add(item)
    event.settings.timezone = "UTC"
    client.post("/dummy/winter/cart/add", {f"item_{item.pk}": "1"}, follow=True)
    page = client.get("/dummy/winter/checkout/questions/", follow=True).content.decode()
    assert "Send me my tickets and a reminder by WhatsApp" in page
    box = re.search(r'<input[^>]*name="pretix_arabybot_consent"[^>]*>', page).group()
    assert "checked" not in box
    client.post(
        "/dummy/winter/checkout/questions/",
        {"email": "mona@example.org", "phone_0": "+966", "phone_1": "501234567", "pretix_arabybot_consent": "on"},
        follow=True,
    )
    with django_capture_on_commit_callbacks(execute=True):
        page = client.post("/dummy/winter/checkout/confirm/", follow=True).content.decode()
    with scopes_disabled():
        order = Order.objects.get()
        assert order.status == Order.STATUS_PAID
    assert [body["to"] for body in api.sent] == ["966501234567"]
    assert order.secret in api.sent[0]["variables"][1]


@pytest.mark.django_db
def test_no_checkbox_without_a_number_or_a_key(event, item, client):
    with scopes_disabled():
        quota = Quota.objects.create(event=event, name="Tickets", size=5)
        quota.items.add(item)
    client.post("/dummy/winter/cart/add", {f"item_{item.pk}": "1"}, follow=True)
    event.settings.order_phone_asked = False
    assert (
        "pretix_arabybot_consent" not in client.get("/dummy/winter/checkout/questions/", follow=True).content.decode()
    )
    event.settings.order_phone_asked = True
    event.settings.delete("pretix_arabybot_key")
    page = client.get("/dummy/winter/checkout/questions/", follow=True).content.decode()
    assert "phone" in page and "pretix_arabybot_consent" not in page


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("code", "heading", "box"),
    [("ar", "رسائل واتساب", "أرسلوا لي تذاكري"), ("de", "WhatsApp-Nachrichten", "Schickt mir meine Tickets")],
)
def test_translations(event, item, client, staff, user, code, heading, box):
    user.locale = code
    user.save()
    assert f"<h1>{heading}</h1>" in staff.get(URL).content.decode()
    event.settings.locales = ["en", code]
    event.settings.locale = code
    with scopes_disabled():
        quota = Quota.objects.create(event=event, name="Tickets", size=5)
        quota.items.add(item)
    client.logout()
    client.cookies["pretix_language"] = code
    client.post("/dummy/winter/cart/add", {f"item_{item.pk}": "1"}, follow=True)
    assert box in client.get("/dummy/winter/checkout/questions/", follow=True).content.decode()
