"""Checks the signed webhooks ArabyBot sends, against the RAW request body."""

import hashlib
import hmac
import json
import re
import time
from typing import Any, Dict, Mapping, Optional, Union

from .errors import ArabyBotError

Body = Union[bytes, bytearray, str]


def verify_store_webhook(
    body: Body,
    secret: str,
    headers: Optional[Mapping[str, Any]] = None,
    signature: Optional[str] = None,
    timestamp: Optional[str] = None,
    tolerance: int = 300,
    now: Optional[int] = None,
) -> Dict[str, Any]:
    """Check a store webhook (``order.created``, ``order.updated``, ``ping``) and return the parsed event.

    The signature is HMAC-SHA256 over ``timestamp + "." + body`` with the webhook's secret, sent in the headers
    ``X-ArabyBot-Signature`` and ``X-ArabyBot-Timestamp``. ``tolerance`` is how many seconds the timestamp may be off
    (0 turns the check off). Raises ArabyBotError ``BAD_SIGNATURE`` or ``STALE_TIMESTAMP``.
    """
    if not secret:
        raise ArabyBotError("secret is required.", "MISSING_PARAMETER")
    raw = _bytes(body)
    sig = signature if signature is not None else _header(headers, "x-arabybot-signature")
    ts = timestamp if timestamp is not None else _header(headers, "x-arabybot-timestamp")
    if not sig or not ts or not str(ts).isdigit():
        raise ArabyBotError("X-ArabyBot-Signature or X-ArabyBot-Timestamp is missing.", "BAD_SIGNATURE")
    if tolerance > 0 and abs((now if now is not None else int(time.time())) - int(ts)) > tolerance:
        raise ArabyBotError("The webhook timestamp is outside the allowed window.", "STALE_TIMESTAMP")
    expected = hmac.new(secret.encode("utf-8"), str(ts).encode("ascii") + b"." + raw, hashlib.sha256).hexdigest()
    if not _equal(sig, expected):
        raise ArabyBotError("The webhook signature does not match.", "BAD_SIGNATURE")
    return _decode(raw)


def verify_otp_webhook(
    body: Body,
    secret: str,
    headers: Optional[Mapping[str, Any]] = None,
    signature: Optional[str] = None,
) -> Dict[str, Any]:
    """Check a verification-code webhook (``otp.verified``) and return the parsed event. The signature is HMAC-SHA256
    over the body with the OTP app's secret."""
    if not secret:
        raise ArabyBotError("secret is required.", "MISSING_PARAMETER")
    raw = _bytes(body)
    sig = signature if signature is not None else _header(headers, "x-arabybot-signature")
    if not sig:
        raise ArabyBotError("X-ArabyBot-Signature is missing.", "BAD_SIGNATURE")
    if not _equal(sig, hmac.new(secret.encode("utf-8"), raw, hashlib.sha256).hexdigest()):
        raise ArabyBotError("The webhook signature does not match.", "BAD_SIGNATURE")
    return _decode(raw)


def _bytes(body: Body) -> bytes:
    if isinstance(body, str):
        return body.encode("utf-8")
    return bytes(body)


def _equal(given: str, expected: str) -> bool:
    given = re.sub(r"^sha256=", "", str(given).strip(), flags=re.IGNORECASE).lower()
    return hmac.compare_digest(given.encode("ascii", "ignore"), expected.encode("ascii"))


def _header(headers: Optional[Mapping[str, Any]], name: str) -> Optional[str]:
    if not headers:
        return None
    for key in headers.keys():
        if str(key).lower() == name:
            value = headers[key]
            if isinstance(value, (list, tuple)):
                value = value[0] if value else None
            return None if value is None else str(value).strip()
    return None


def _decode(raw: bytes) -> Dict[str, Any]:
    try:
        data = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        data = None
    if not isinstance(data, dict):
        raise ArabyBotError("The webhook body is not JSON.", "BAD_BODY")
    return data
