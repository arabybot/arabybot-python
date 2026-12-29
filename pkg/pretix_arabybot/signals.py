from django import forms
from django.dispatch import receiver
from django.urls import resolve, reverse
from django.utils.translation import gettext_lazy as _, gettext_noop
from django_scopes import scopes_disabled
from i18nfield.strings import LazyI18nString
from pretix.base.logentrytypes import (
    NoOpShredderMixin,
    OrderLogEntryType,
    log_entry_types,
)
from pretix.base.settings import settings_hierarkey
from pretix.base.signals import order_paid, periodic_task
from pretix.control.signals import nav_event_settings
from pretix.helpers.periodic import minimum_interval
from pretix.presale.signals import contact_form_fields

from . import messages

settings_hierarkey.add_default(messages.REMINDER_HOURS, "24", int)
settings_hierarkey.add_default(
    messages.CONSENT_TEXT,
    LazyI18nString.from_gettext(
        gettext_noop("Send me my tickets and a reminder by WhatsApp, to the phone number above.")
    ),
    LazyI18nString,
)
settings_hierarkey.add_default(messages.setting(messages.CONFIRMATION, "variables"), "{name}\n{event}\n{url}", str)
settings_hierarkey.add_default(
    messages.setting(messages.REMINDER, "variables"), "{name}\n{event}\n{event_begin_time}\n{url}", str
)


@receiver(nav_event_settings, dispatch_uid="pretix_arabybot_nav_settings")
def nav_settings(sender, request, **kwargs):
    url = resolve(request.path_info)
    return [
        {
            "label": _("WhatsApp"),
            "url": reverse(
                "plugins:pretix_arabybot:settings",
                kwargs={"event": request.event.slug, "organizer": request.organizer.slug},
            ),
            "active": url.namespace == "plugins:pretix_arabybot",
        }
    ]


@receiver(contact_form_fields, dispatch_uid="pretix_arabybot_contact_form_fields")
def ask_for_consent(sender, **kwargs):
    if not sender.settings.order_phone_asked or not messages.is_configured(sender):
        return {}
    label = sender.settings.get(messages.CONSENT_TEXT, as_type=LazyI18nString)
    return {messages.CONSENT: forms.BooleanField(label=label, required=False)}


@receiver(order_paid, dispatch_uid="pretix_arabybot_order_paid")
def confirm(sender, order, **kwargs):
    from .tasks import queue

    if messages.is_configured(sender, messages.CONFIRMATION) and messages.wants_messages(order):
        queue(order, messages.CONFIRMATION)


@receiver(periodic_task, dispatch_uid="pretix_arabybot_periodic")
@minimum_interval(minutes_after_success=5)
@scopes_disabled()
def remind(sender, **kwargs):
    from . import reminders

    reminders.queue_due()
    reminders.queue_lost()


@log_entry_types.new_from_dict(
    {
        "pretix_arabybot.confirmation.sent": _("The confirmation was handed to WhatsApp."),
        "pretix_arabybot.confirmation.failed": _("The confirmation could not be sent by WhatsApp: {error}"),
        "pretix_arabybot.reminder.sent": _("The reminder was handed to WhatsApp."),
        "pretix_arabybot.reminder.failed": _("The reminder could not be sent by WhatsApp: {error}"),
    }
)
class WhatsAppLogEntryType(NoOpShredderMixin, OrderLogEntryType):
    """The entries hold no personal data."""
