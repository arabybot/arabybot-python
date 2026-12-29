import inspect
import json
from datetime import timedelta
from decimal import Decimal

import pytest
from arabybot import ArabyBot
from django.utils import translation
from django.utils.timezone import now
from django_scopes import scopes_disabled
from pretix.base.models import Event, Item, Order, OrderPosition, Organizer, Team, User

from pretix_arabybot import messages


@pytest.hookimpl(hookwrapper=True)
def pytest_fixture_setup(fixturedef, request):
    # As in pretix's own tests: fixtures run without django-scopes.
    if inspect.isgeneratorfunction(fixturedef.func):
        yield
    else:
        with scopes_disabled():
            yield


@pytest.fixture(autouse=True)
def reset_locale():
    translation.activate("en")


class FakeArabyBot:
    """Stands in for ArabyBot's send API: keeps what it was asked and gives the answers it is told to give."""

    def __init__(self):
        self.sent = []
        self.asked = []
        self.answers = []
        self.templates = [
            template("ticket_ready", "en", "Your tickets for {{1}} are ready: {{2}} See you there!"),
            template("see_you_soon", "en", "{{1}} starts on {{2}}. Your tickets: {{3}} See you soon!"),
            template("two_languages", "en", "{{1}} {{2}} {{3}}"),
            template("two_languages", "ar", "{{1}} {{2}} {{3}}"),
            template("waiting", "en", "{{1}} {{2}} {{3}}", status="PENDING"),
            template("with_button", "en", "{{1}} {{2}} {{3}}", buttons=["x"]),
        ]

    def __call__(self, method, url, headers, body, timeout):
        self.asked.append((method, url, headers))
        if self.answers:
            status, answer = self.answers.pop(0)
        elif method == "GET":
            status, answer = 200, {"success": True, "templates": self.templates}
        else:
            status, answer = 200, {"success": True, "id": 77, "status": "accepted", "duplicate": False}
        if method == "POST":
            self.sent.append(json.loads(body))
        return status, {}, json.dumps(answer).encode()


def template(name, language, body, status="APPROVED", **example):
    return {
        "name": name,
        "language": language,
        "category": "UTILITY",
        "status": status,
        "body": body,
        "example": {"to": "966501234567", "template": name, "variables": []} | example,
    }


@pytest.fixture(autouse=True)
def api(monkeypatch):
    fake = FakeArabyBot()
    monkeypatch.setattr(messages, "client", lambda key: ArabyBot(send_key=key, http=fake, sleep=lambda s: None))
    return fake


@pytest.fixture
def event():
    organizer = Organizer.objects.create(name="Dummy", slug="dummy")
    event = Event.objects.create(
        organizer=organizer,
        name="Winter concert",
        slug="winter",
        live=True,
        date_from=now() + timedelta(days=5),
        plugins="pretix_arabybot,pretix.plugins.banktransfer",
    )
    event.settings.order_phone_asked = True
    event.settings.pretix_arabybot_key = "abk_test"
    event.settings.pretix_arabybot_confirmation_template = "ticket_ready"
    event.settings.pretix_arabybot_reminder_template = "see_you_soon"
    return event


@pytest.fixture
def item(event):
    return Item.objects.create(event=event, name="Ticket", default_price=Decimal("23.00"))


@pytest.fixture
def make_order(event, item):
    @scopes_disabled()
    def make(code="FOO", consent=True, phone="+966501234567", status=Order.STATUS_PENDING, subevents=(None,), **kwargs):
        values = {
            "event": event,
            "code": code,
            "email": "dummy@dummy.test",
            "phone": phone,
            "status": status,
            "locale": "en",
            "datetime": now() - timedelta(days=3),
            "expires": now() + timedelta(days=10),
            "total": Decimal("23.00"),
            "sales_channel": event.organizer.sales_channels.get(identifier="web"),
            "meta_info": json.dumps({"contact_form_data": {"email": "dummy@dummy.test", messages.CONSENT: consent}}),
        }
        order = Order.objects.create(**(values | kwargs))
        for n, subevent in enumerate(subevents, 1):
            OrderPosition.objects.create(
                order=order,
                item=item,
                variation=None,
                price=Decimal("23.00"),
                attendee_name_parts={"full_name": "Mona Ali", "_scheme": "full"},
                secret=f"secret{code}{n}",
                positionid=n,
                subevent=subevent,
            )
        return order

    return make


@pytest.fixture
def user(event):
    user = User.objects.create_user("dummy@dummy.test", "dummy")
    return user


@pytest.fixture
def staff(event, user, client):
    """Signed in, with every right for this event."""
    team = Team.objects.create(organizer=event.organizer, name="Admins", all_events=True)
    if hasattr(Team, "all_event_permissions") or any(
        f.name == "all_event_permissions" for f in Team._meta.get_fields()
    ):
        team.all_event_permissions = True
        team.all_organizer_permissions = True
    else:
        team.can_change_event_settings = True
        team.can_view_orders = True
    team.save()
    team.members.add(user)
    client.login(email="dummy@dummy.test", password="dummy")
    return client
