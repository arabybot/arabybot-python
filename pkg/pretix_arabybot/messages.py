"""What is sent to whom: settings, consent, the texts of a message."""

import hashlib
import re

from arabybot import ArabyBot
from django.utils.formats import date_format
from pretix.base.email import get_email_context
from pretix.base.i18n import language
from pretix.base.models import InvoiceAddress
from pretix.base.services.placeholders import get_available_placeholders
from pretix.helpers.format import format_map

from . import __version__

PLUGIN = "pretix_arabybot"
KEY = "pretix_arabybot_key"
SENDER = "pretix_arabybot_sender"
CONSENT = "pretix_arabybot_consent"
CONSENT_TEXT = "pretix_arabybot_consent_text"
REMINDER_HOURS = "pretix_arabybot_reminder_hours"

CONFIRMATION = "confirmation"
REMINDER = "reminder"
KINDS = (CONFIRMATION, REMINDER)

LONGEST = 300


def setting(kind, name):
    return f"pretix_arabybot_{kind}_{name}"


def client(key):
    return ArabyBot(send_key=key, timeout=20, app_info=f"pretix-arabybot/{__version__}")


def is_configured(event, kind=None):
    kinds = [kind] if kind else KINDS
    return bool(event.settings.get(KEY)) and any(event.settings.get(setting(k, "template")) for k in kinds)


def wants_messages(order):
    """Only somebody who ticked the box in the checkout and left a number gets a message."""
    form = (order.meta_info_data or {}).get("contact_form_data") or {}
    return bool(order.phone) and form.get(CONSENT) is True


def number(order):
    return re.sub(r"\D", "", str(order.phone))


def reference(order, key):
    """ArabyBot never sends the same reference twice, so a repeated try cannot become a second message."""
    return "pretix-" + hashlib.sha256(f"{order.secret}:{key}".encode()).hexdigest()[:40]


def lines(text):
    return [line.strip() for line in (text or "").splitlines() if line.strip()]


def one_line(text):
    """WhatsApp refuses a value that is empty or has line breaks, tabs or long runs of spaces."""
    line = " ".join(str(text).split())
    if len(line) > LONGEST:
        line = line[: LONGEST - 1].rstrip() + "…"
    return line or "-"


def placeholders(event):
    """pretix's own, and {start}: pretix has the time an event begins, but not the day."""
    return {"start", *get_available_placeholders(event, ["event", "order", "event_or_subevent"])}


def variables(order, kind, subevent=None):
    event = order.event
    try:
        address = order.invoice_address
    except InvoiceAddress.DoesNotExist:
        address = InvoiceAddress(order=order)
    positions = order.positions.all()
    if subevent:
        positions = positions.filter(subevent=subevent)
    person = address if address.name or address.company else positions.first() or address
    with language(order.locale, event.settings.region):
        context = get_email_context(
            event=event,
            order=order,
            event_or_subevent=subevent or event,
            invoice_address=address,
            position_or_address=person,
        )
        context["start"] = date_format((subevent or event).date_from.astimezone(event.timezone), "DATETIME_FORMAT")
        return [one_line(format_map(line, context)) for line in lines(event.settings.get(setting(kind, "variables")))]
