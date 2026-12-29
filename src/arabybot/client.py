"""The ArabyBot client."""

import os
from typing import Callable, Optional

from ._transport import HttpCallable, Transport
from .resources import Otp, Store, WhatsApp

VERSION = "1.0.0"
DEFAULT_BASE_URL = "https://app.arabybot.com"


def _option(value: Optional[str], env: str) -> Optional[str]:
    if value is None or value == "":
        value = os.environ.get(env)
    value = (value or "").strip()
    return value or None


class ArabyBot:
    """``client.whatsapp``, ``client.otp`` and ``client.store``.

    Keys not given fall back to the environment variables ``ARABYBOT_SEND_KEY``, ``ARABYBOT_OTP_PUBLIC_KEY``,
    ``ARABYBOT_OTP_SECRET`` and ``ARABYBOT_STORE_KEY``.

    Args:
        timeout: seconds to wait for an answer (30).
        max_retries: tries after a short 429, and after a lost answer or a 502/503/504 for reads and sends with a
            reference (2).
        max_retry_wait: the longest wait in seconds accepted before trying again after a 429 (60).
        app_info: added to the User-Agent, e.g. ``"my-shop/2.1"``.
        http: a callable ``(method, url, headers, body_bytes_or_None, timeout) -> (status, headers, body_bytes)`` in
            place of the built-in urllib client.
    """

    def __init__(
        self,
        send_key: Optional[str] = None,
        store_key: Optional[str] = None,
        otp_public_key: Optional[str] = None,
        otp_secret: Optional[str] = None,
        base_url: str = DEFAULT_BASE_URL,
        timeout: float = 30.0,
        max_retries: int = 2,
        max_retry_wait: int = 60,
        app_info: Optional[str] = None,
        http: Optional[HttpCallable] = None,
        sleep: Optional[Callable[[float], None]] = None,
    ) -> None:
        transport = Transport(
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            max_retry_wait=max_retry_wait,
            http=http,
            sleep=sleep,
            app_info=app_info,
            version=VERSION,
        )
        self.whatsapp = WhatsApp(transport, _option(send_key, "ARABYBOT_SEND_KEY"))
        self.otp = Otp(transport, _option(otp_public_key, "ARABYBOT_OTP_PUBLIC_KEY"), _option(otp_secret, "ARABYBOT_OTP_SECRET"))
        self.store = Store(transport, _option(store_key, "ARABYBOT_STORE_KEY"))
