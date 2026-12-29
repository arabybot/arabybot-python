"""The official Python SDK for ArabyBot: WhatsApp templates and messages, WhatsApp verification codes (OTP), and the
store API (orders, products, signed webhooks).

    from arabybot import ArabyBot

    client = ArabyBot(send_key="abk_…")
    client.whatsapp.send_template(to="966501234567", template="order_shipped", language="ar", variables=["Sara", "1042"])
"""

from ._transport import TransportError
from .client import DEFAULT_BASE_URL, VERSION, ArabyBot
from .errors import ArabyBotError
from .resources import ORDER_STATUSES
from .webhooks import verify_otp_webhook, verify_store_webhook

__version__ = VERSION

__all__ = [
    "ArabyBot",
    "ArabyBotError",
    "TransportError",
    "ORDER_STATUSES",
    "verify_store_webhook",
    "verify_otp_webhook",
    "DEFAULT_BASE_URL",
    "__version__",
]
