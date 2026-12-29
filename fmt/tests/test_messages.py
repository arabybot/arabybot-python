from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.management import call_command
from django.utils.timezone import now
from django_scopes import scope, scopes_disabled
from pretix.base.models import Order
from pretix.base.signals import periodic_task

from pretix_arabybot import messages
from pretix_arabybot.models import Message


def pay(order, django_capture_on_commit_callbacks):
    with scope(organizer=order.event.organizer), django_capture_on_commit_callbacks(execute=True):
        payment = order.payments.create(provider="manual", amount=order.total, state="created")
        payment.confirm(send_mail=False)
    order.refresh_from_db()
    assert order.status == Order.STATUS_PAID


def cron(django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        periodic_task.send(None)


def history(order):
    with scopes_disabled():
        return [
            str(entry.display()) for entry in order.all_logentries() if entry.action_type.startswith("pretix_arabybot")
        ]


@pytest.mark.django_db
def test_the_buyer_gets_the_tickets_once(make_order, api, django_capture_on_commit_callbacks):
    order = make_order()
    pay(order, django_capture_on_commit_callbacks)
    assert len(api.sent) == 1
    body = api.sent[0]
    assert body["to"] == "966501234567"
    assert body["template"] == "ticket_ready"
    assert len(body["variables"]) == 2 and body["variables"][0] == "Winter concert"
    assert f"/dummy/winter/order/FOO/{order.secret}/" in body["variables"][1]
    assert len(body["reference"]) == 47 and "FOO" not in body["reference"]
    assert "language" not in body and "from" not in body
    assert api.asked[0][2]["Authorization"] == "Bearer abk_test"
    assert history(order) == ["The confirmation was handed to WhatsApp."]

    # An order that was changed and paid again does not bring a second one.
    with scope(organizer=order.event.organizer):
        order.status = Order.STATUS_PENDING
        order.total += Decimal("5.00")
        order.save()
    with scope(organizer=order.event.organizer), django_capture_on_commit_callbacks(execute=True):
        order.payments.create(provider="manual", amount=Decimal("5.00"), state="created").confirm(send_mail=False)
    assert len(api.sent) == 1


@pytest.mark.django_db
@pytest.mark.parametrize("changes", [{"consent": False}, {"phone": None}, {"meta_info": "{}"}, {"meta_info": None}])
def test_nothing_without_consent_and_a_number(make_order, api, changes, django_capture_on_commit_callbacks):
    pay(make_order(**changes), django_capture_on_commit_callbacks)
    assert api.sent == []
    with scopes_disabled():
        assert not Message.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize("name", ["pretix_arabybot_key", "pretix_arabybot_confirmation_template"])
def test_nothing_before_it_is_set_up(event, make_order, api, name, django_capture_on_commit_callbacks):
    event.settings.delete(name)
    pay(make_order(), django_capture_on_commit_callbacks)
    assert api.sent == []


@pytest.mark.django_db
def test_language_and_sender(event, make_order, api, django_capture_on_commit_callbacks):
    event.settings.pretix_arabybot_confirmation_language = "ar"
    event.settings.pretix_arabybot_sender = "201001234567"
    event.settings.pretix_arabybot_confirmation_variables = (
        "Order {code}\n\n {total_with_currency} \n{event_location}\n{name}"
    )
    pay(make_order(), django_capture_on_commit_callbacks)
    body = api.sent[0]
    assert (body["language"], body["from"]) == ("ar", "201001234567")
    assert body["variables"][0] == "Order FOO"
    assert "23.00" in body["variables"][1]
    assert body["variables"][2:] == ["-", "Mona Ali"]


@pytest.mark.django_db
def test_a_refusal_is_in_the_history(make_order, api, django_capture_on_commit_callbacks):
    api.answers = [
        (
            422,
            {
                "success": False,
                "error_code": "TEMPLATE_NOT_APPROVED",
                "message_en": "The template for +966 501234567 is not approved.",
            },
        )
    ]
    order = make_order()
    pay(order, django_capture_on_commit_callbacks)
    assert history(order) == ["The confirmation could not be sent by WhatsApp: The template for … is not approved."]
    with scopes_disabled():
        assert Message.objects.get().state == Message.FAILED


@pytest.mark.django_db
def test_a_short_failure_is_tried_again(make_order, api, django_capture_on_commit_callbacks):
    down = (503, {"success": False, "error_code": "SERVER", "message_en": "Try again."})
    api.answers = [down] * 3  # the client tries three times by itself, then the task starts again
    order = make_order()
    with django_capture_on_commit_callbacks(execute=True):
        pay(order, django_capture_on_commit_callbacks)
    if len(api.sent) == 3:
        with scopes_disabled():
            assert Message.objects.get().state == Message.QUEUED
        assert history(order) == []
    assert len({body["reference"] for body in api.sent}) == 1


@pytest.mark.django_db
def test_a_lost_message_is_started_again(make_order, api, django_capture_on_commit_callbacks):
    order = make_order(status=Order.STATUS_PAID)
    with scopes_disabled():
        message = Message.objects.create(order=order, key=messages.CONFIRMATION)
        cron(django_capture_on_commit_callbacks)
        assert api.sent == []
        Message.objects.filter(pk=message.pk).update(updated=now() - timedelta(hours=3))
        cron(django_capture_on_commit_callbacks)
        assert len(api.sent) == 1
        message.refresh_from_db()
        assert message.state == Message.SENT


@pytest.mark.django_db
def test_the_reminder_comes_when_it_is_due(event, make_order, api, django_capture_on_commit_callbacks):
    order = make_order(status=Order.STATUS_PAID)
    make_order("NOTPAID")
    make_order("NOTASKED", consent=False, status=Order.STATUS_PAID)
    make_order("GONE", status=Order.STATUS_CANCELED)
    cron(django_capture_on_commit_callbacks)
    assert api.sent == []  # five days are left, the default is 24 hours

    event.date_from = now() + timedelta(hours=23)
    event.save()
    make_order("LATE", status=Order.STATUS_PAID, datetime=now() - timedelta(minutes=10))
    cron(django_capture_on_commit_callbacks)
    cron(django_capture_on_commit_callbacks)
    assert [body["template"] for body in api.sent] == ["see_you_soon"]
    name, start, url = api.sent[0]["variables"]
    assert name == "Winter concert"
    assert str(event.date_from.year) in start and ":" in start
    assert url.startswith("http")
    assert history(order) == ["The reminder was handed to WhatsApp."]


@pytest.mark.django_db
def test_no_reminder_once_the_event_has_started(event, make_order, api, django_capture_on_commit_callbacks):
    order = make_order(status=Order.STATUS_PAID)
    event.date_from = now() - timedelta(minutes=5)
    event.save()
    cron(django_capture_on_commit_callbacks)
    with scopes_disabled():
        assert not Message.objects.exists()
        # One that waited too long in the queue
        from pretix_arabybot.tasks import start

        message = Message.objects.create(order=order, key=messages.REMINDER)
        with django_capture_on_commit_callbacks(execute=True):
            start(message, order)
        message.refresh_from_db()
    assert message.state == Message.SKIPPED
    assert api.sent == []


@pytest.mark.django_db
def test_every_date_of_a_series_has_its_own_reminder(event, make_order, api, django_capture_on_commit_callbacks):
    with scopes_disabled():
        event.has_subevents = True
        event.save()
        soon = event.subevents.create(name="Friday", active=True, date_from=now() + timedelta(hours=5))
        later = event.subevents.create(name="Saturday", active=True, date_from=now() + timedelta(hours=20))
        far = event.subevents.create(name="Sunday", active=True, date_from=now() + timedelta(days=9))
        hidden = event.subevents.create(name="Hidden", active=False, date_from=now() + timedelta(hours=5))
        order = make_order(status=Order.STATUS_PAID, subevents=(soon, soon, later, far, hidden))
    event.settings.pretix_arabybot_reminder_variables = "{event}"
    cron(django_capture_on_commit_callbacks)
    cron(django_capture_on_commit_callbacks)
    texts = sorted(body["variables"][0] for body in api.sent)
    assert len(texts) == 2
    assert "Friday" in texts[0] and "Saturday" in texts[1]
    with scopes_disabled():
        assert {m.key for m in Message.objects.filter(order=order)} == {f"reminder:{soon.pk}", f"reminder:{later.pk}"}


@pytest.mark.django_db
def test_nothing_when_the_plugin_is_switched_off(event, make_order, api, django_capture_on_commit_callbacks):
    event.plugins = "pretix.plugins.banktransfer"
    event.date_from = now() + timedelta(hours=3)
    event.save()
    make_order("PAID", status=Order.STATUS_PAID)
    pay(make_order(), django_capture_on_commit_callbacks)
    cron(django_capture_on_commit_callbacks)
    assert api.sent == []


def test_one_line():
    assert messages.one_line(" a\n\tb    c ") == "a b c"
    assert messages.one_line("") == "-"
    assert len(messages.one_line("x" * 999)) == 300


@pytest.mark.django_db
def test_no_migration_is_missing():
    call_command("makemigrations", "pretix_arabybot", check=True, dry_run=True)
