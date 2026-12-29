"""Finds the reminders that are due. pretix calls this from its periodic task, every few minutes."""

from datetime import timedelta

from django.db.models import Q
from django.utils.timezone import now
from pretix.base.models import Event, Order

from . import messages
from .models import Message
from .tasks import queue, start

MOST_HOURS = 24 * 14


def queue_due():
    soon = now() + timedelta(hours=MOST_HOURS)
    events = Event.objects.filter(plugins__contains=messages.PLUGIN, live=True).filter(
        Q(has_subevents=True) | Q(date_from__gt=now(), date_from__lte=soon)
    )
    for event in events.select_related("organizer"):
        if messages.PLUGIN not in event.get_plugins() or not messages.is_configured(event, messages.REMINDER):
            continue
        before = timedelta(hours=event.settings.get(messages.REMINDER_HOURS, as_type=int))
        if event.has_subevents:
            for date in event.subevents.filter(active=True, date_from__gt=now(), date_from__lte=now() + before):
                queue_for(event, date.date_from - before, date)
        elif event.date_from <= now() + before:
            queue_for(event, event.date_from - before)


def queue_for(event, due, subevent=None):
    """Somebody who bought a ticket after the reminder was due has just had the confirmation."""
    key = f"{messages.REMINDER}:{subevent.pk}" if subevent else messages.REMINDER
    orders = Order.objects.filter(
        event=event, status=Order.STATUS_PAID, datetime__lt=due, meta_info__contains=messages.CONSENT
    ).exclude(arabybot_messages__key=key)
    if subevent:
        orders = orders.filter(all_positions__subevent=subevent, all_positions__canceled=False)
    for order in orders.distinct():
        if messages.wants_messages(order):
            queue(order, messages.REMINDER, subevent)


def queue_lost():
    """A worker that was stopped can lose a message. Its reference makes it safe to start again."""
    lost = Message.objects.filter(
        state=Message.QUEUED, updated__lt=now() - timedelta(hours=2), created__gt=now() - timedelta(days=2)
    )
    for message in lost.select_related("order"):
        message.save(update_fields=["updated"])
        start(message, message.order)
