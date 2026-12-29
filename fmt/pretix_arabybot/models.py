from django.db import models


class Message(models.Model):
    """One WhatsApp message to the buyer of an order. It holds no personal data: the number stays in the order."""

    QUEUED = "queued"
    SENT = "sent"
    FAILED = "failed"
    SKIPPED = "skipped"
    STATES = [(s, s) for s in (QUEUED, SENT, FAILED, SKIPPED)]

    order = models.ForeignKey("pretixbase.Order", on_delete=models.CASCADE, related_name="arabybot_messages")
    # "confirmation", "reminder", or "reminder:<id of the date>" in an event series
    key = models.CharField(max_length=60)
    state = models.CharField(max_length=10, choices=STATES, default=QUEUED)
    created = models.DateTimeField(auto_now_add=True)
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["order", "key"], name="pretix_arabybot_once")]
