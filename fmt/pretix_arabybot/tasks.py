import logging
import re

from arabybot import ArabyBotError
from django.utils.timezone import now
from pretix.base.models import Order
from pretix.base.services.tasks import TransactionAwareProfiledEventTask
from pretix.celery_app import app

from . import messages
from .models import Message

logger = logging.getLogger(__name__)

RETRIES = 5
# After an answer with one of these the same request can work a little later.
TEMPORARY = (0, 408, 425, 429, 500, 502, 503, 504)


def queue(order, kind, subevent=None):
    """Hand one message to the background worker, once per order and kind."""
    key = f"{kind}:{subevent.pk}" if subevent else kind
    message, created = Message.objects.get_or_create(order=order, key=key)
    if created:
        start(message, order)


def start(message, order):
    send_message.apply_async(kwargs={"event": order.event_id, "message_id": message.pk})


@app.task(base=TransactionAwareProfiledEventTask, bind=True, acks_late=True, max_retries=RETRIES)
def send_message(self, event, message_id):
    message = Message.objects.select_related("order").get(pk=message_id, order__event=event)
    order = message.order
    kind, _colon, date = message.key.partition(":")
    subevent = event.subevents.filter(pk=date).first() if date else None

    if message.state != Message.QUEUED:
        return
    if not still_wanted(order, kind, date, subevent):
        finish(message, Message.SKIPPED)
        return

    try:
        answer = messages.client(event.settings.get(messages.KEY)).whatsapp.send_template(
            messages.number(order),
            event.settings.get(messages.setting(kind, "template")),
            language=event.settings.get(messages.setting(kind, "language")) or None,
            variables=messages.variables(order, kind, subevent) or None,
            from_=event.settings.get(messages.SENDER) or None,
            reference=messages.reference(order, message.key),
        )
    except ArabyBotError as e:
        if e.status in TEMPORARY and e.code != "NO_KEY" and self.request.retries < RETRIES:
            raise self.retry(exc=e, countdown=max(e.retry_after or 0, 60 * 2**self.request.retries))
        logger.warning("ArabyBot refused a message of event %s: %s", event.slug, e.code)
        finish(message, Message.FAILED)
        order.log_action(f"pretix_arabybot.{kind}.failed", data={"error": without_numbers(e.message), "code": e.code})
    else:
        finish(message, Message.SENT)
        order.log_action(f"pretix_arabybot.{kind}.sent", data={"id": answer.get("id")})


def without_numbers(text):
    """The order's history is kept when personal data is shredded, so it must not hold a phone number."""
    return re.sub(r"\+?\d[\d ]{5,}\d", "…", text)


def still_wanted(order, kind, date, subevent):
    event = order.event
    if messages.PLUGIN not in event.get_plugins() or not messages.is_configured(event, kind):
        return False
    if order.status != Order.STATUS_PAID or not messages.wants_messages(order):
        return False
    if date and not subevent:
        return False
    return kind != messages.REMINDER or (subevent or event).date_from > now()


def finish(message, state):
    message.state = state
    message.save(update_fields=["state", "updated"])
