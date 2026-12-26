"""The three APIs: WhatsApp send, verification codes (OTP) and the store."""

import hashlib
import hmac
import urllib.parse
from typing import Any, Dict, Iterator, List, Optional

from ._transport import Transport
from .errors import ArabyBotError

ORDER_STATUSES = ("new", "confirmed", "preparing", "shipped", "delivered", "returned", "cancelled")


def _required(value: Any, name: str) -> str:
    if value is None or isinstance(value, (dict, list, tuple)) or str(value).strip() == "":
        raise ArabyBotError("{} is required.".format(name), "MISSING_PARAMETER")
    return str(value).strip()


def _segment(value: Any, name: str) -> str:
    return urllib.parse.quote(_required(value, name), safe="")


def _clean(params: Dict[str, Any]) -> Dict[str, Any]:
    """Drop arguments that were not given (None), keep everything else as is."""
    return {k: v for k, v in params.items() if v is not None}


class WhatsApp:
    """WhatsApp send API: key ``abk_…`` from «Developer tools» in the ArabyBot dashboard."""

    def __init__(self, transport: Transport, key: Optional[str]) -> None:
        self._t = transport
        self._key = key

    def me(self) -> Dict[str, Any]:
        """The key's name and the WhatsApp numbers it can send from."""
        return self._call("GET", "/me")

    def templates(self, from_: Optional[str] = None) -> Dict[str, Any]:
        """The account's templates with their status, body and a ready request example."""
        return self._call("GET", "/templates", query={"from": from_})

    def send_template(
        self,
        to: str,
        template: str,
        language: Optional[str] = None,
        variables: Optional[List[Any]] = None,
        header: Optional[str] = None,
        buttons: Optional[List[str]] = None,
        from_: Optional[str] = None,
        reference: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Send an approved template. Answers ``id``, ``status`` (accepted) and ``duplicate``.

        ``reference`` is your own id for the message: the same reference is never sent twice, and with one the SDK
        can safely try again after a lost answer.
        """
        body = _clean({
            "to": _required(to, "to"),
            "template": _required(template, "template"),
            "language": language,
            "variables": list(variables) if variables is not None else None,
            "header": header,
            "buttons": list(buttons) if buttons is not None else None,
            "from": from_,
            "reference": reference,
        })
        return self._call("POST", "/messages/template", body=body, idempotent=bool(reference))

    def send_text(self, to: str, text: str, from_: Optional[str] = None, reference: Optional[str] = None) -> Dict[str, Any]:
        """Send a text inside the 24 hours after the customer's last message."""
        body = _clean({"to": _required(to, "to"), "text": _required(text, "text"), "from": from_, "reference": reference})
        return self._call("POST", "/messages/text", body=body, idempotent=bool(reference))

    def message(self, message_id: Any) -> Dict[str, Any]:
        """Where a message is: accepted, queued, sent, delivered, read or failed."""
        return self._call("GET", "/messages/" + _segment(message_id, "message_id"))

    def _call(self, method: str, path: str, query: Optional[Dict[str, Any]] = None, body: Optional[Dict[str, Any]] = None,
              idempotent: Optional[bool] = None) -> Dict[str, Any]:
        key = self._key

        def auth(_raw: bytes) -> Dict[str, str]:
            if not key:
                raise ArabyBotError("No WhatsApp send key: pass send_key (abk_…) or set ARABYBOT_SEND_KEY.", "NO_KEY")
            return {"Authorization": "Bearer " + key}

        return self._t.request(method, "/api/v1" + path, query, body, auth, True, idempotent)


class Otp:
    """Verification codes over WhatsApp: public key ``ab_otp_…`` and secret ``sk_otp_…`` of an OTP app.

    With the secret, every request is signed (``X-Signature: sha256=…``), which matches the app's «Sign requests»
    setting. A code limit (``cooldown``, ``rate_limit_phone``) is never retried silently: you get the error with
    ``retry_after`` and decide what to tell the person.
    """

    def __init__(self, transport: Transport, public_key: Optional[str], secret: Optional[str]) -> None:
        self._t = transport
        self._public_key = public_key
        self._secret = secret

    def send(self, phone: str, lang: Optional[str] = None, length: Optional[int] = None,
             expiry_seconds: Optional[int] = None, metadata: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Send a code. Answers ``request_id``, ``expires_in`` and ``expires_at``."""
        body = _clean({"phone": _required(phone, "phone"), "lang": lang, "length": length,
                       "expiry_seconds": expiry_seconds, "metadata": metadata})
        return self._call("POST", "/send", body)

    def verify(self, request_id: str, code: str) -> Dict[str, Any]:
        """Check the code the person typed. A wrong code raises ArabyBotError with code ``invalid_code`` and
        ``attempts_remaining``."""
        return self._call("POST", "/verify", {"request_id": _required(request_id, "request_id"), "code": _required(code, "code")})

    def resend(self, request_id: str) -> Dict[str, Any]:
        """Send the same request's code again."""
        return self._call("POST", "/resend", {"request_id": _required(request_id, "request_id")})

    def status(self, request_id: str) -> Dict[str, Any]:
        """pending, verified, expired, consumed or failed."""
        return self._call("GET", "/status/" + _segment(request_id, "request_id"))

    def ping(self) -> Dict[str, Any]:
        """The app behind the key and its settings."""
        return self._call("GET", "/ping")

    def _call(self, method: str, path: str, body: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        public_key, secret = self._public_key, self._secret

        def auth(raw: bytes) -> Dict[str, str]:
            if not public_key:
                raise ArabyBotError("No OTP public key: pass otp_public_key (ab_otp_…) or set ARABYBOT_OTP_PUBLIC_KEY.", "NO_KEY")
            headers = {"X-Public-Key": public_key}
            if secret:
                headers["X-Signature"] = "sha256=" + hmac.new(secret.encode("utf-8"), raw, hashlib.sha256).hexdigest()
            return headers

        return self._t.request(method, "/wa_otp_api" + path, None, body, auth, False, method == "GET")


class Store:
    """Store API: key ``abst_…`` (read or write) from the store settings."""

    ORDER_STATUSES = ORDER_STATUSES

    def __init__(self, transport: Transport, key: Optional[str]) -> None:
        self._t = transport
        self._key = key

    def info(self) -> Dict[str, Any]:
        """The store's name, currency, country, status and address. Also a key test."""
        return self._call("GET", "/store")

    def orders(self, status: Optional[str] = None, since: Optional[str] = None, page: Optional[int] = None) -> Dict[str, Any]:
        """One page of orders, newest first, 50 a page: ``orders`` and ``has_more``."""
        return self._call("GET", "/orders", query={"status": status, "since": since, "page": page})

    def each_order(self, status: Optional[str] = None, since: Optional[str] = None) -> Iterator[Dict[str, Any]]:
        """Every matching order, page after page."""
        for page in range(1, 1001):
            res = self.orders(status=status, since=since, page=page)
            for order in res.get("orders") or []:
                yield order
            if not res.get("has_more"):
                return

    def order(self, number: Any) -> Dict[str, Any]:
        """One order by its number."""
        return self._call("GET", "/orders/" + _segment(number, "number"))

    def update_order_status(self, number: Any, status: str, note: Optional[str] = None) -> Dict[str, Any]:
        """Move an order to another status (write key)."""
        return self._call("POST", "/orders/" + _segment(number, "number") + "/status",
                          body=_clean({"status": _required(status, "status"), "note": note}))

    def add_tracking(self, number: Any, carrier: Optional[str] = None, tracking_number: Optional[str] = None,
                     url: Optional[str] = None) -> Dict[str, Any]:
        """Add shipping tracking to an order (write key)."""
        return self._call("POST", "/orders/" + _segment(number, "number") + "/tracking",
                          body=_clean({"carrier": carrier, "number": tracking_number, "url": url}))

    def products(self, page: Optional[int] = None) -> Dict[str, Any]:
        """One page of products with their variants and stock, 100 a page: ``products`` and ``has_more``."""
        return self._call("GET", "/products", query={"page": page})

    def each_product(self) -> Iterator[Dict[str, Any]]:
        """Every product, page after page."""
        for page in range(1, 1001):
            res = self.products(page=page)
            for product in res.get("products") or []:
                yield product
            if not res.get("has_more"):
                return

    def update_stock(self, product_id: Any, stock: Optional[int] = None, delta: Optional[int] = None,
                     variant_id: Optional[int] = None) -> Dict[str, Any]:
        """Set a product's stock, or change it by a difference (write key)."""
        if stock is None and delta is None:
            raise ArabyBotError("stock or delta is required.", "MISSING_PARAMETER")
        return self._call("POST", "/products/" + _segment(product_id, "product_id") + "/stock",
                          body=_clean({"stock": stock, "delta": delta, "variant_id": variant_id}))

    _UNSET = object()

    def update_price(self, product_id: Any, price: Any, compare_at_price: Any = _UNSET,
                     variant_id: Optional[int] = None) -> Dict[str, Any]:
        """Set a product's (or one variant's) price (write key). ``compare_at_price=None`` clears it."""
        if price is None or str(price).strip() == "":
            raise ArabyBotError("price is required.", "MISSING_PARAMETER")
        body = {"price": price}  # type: Dict[str, Any]
        if compare_at_price is not Store._UNSET:
            body["compare_at_price"] = compare_at_price
        if variant_id is not None:
            body["variant_id"] = variant_id
        return self._call("POST", "/products/" + _segment(product_id, "product_id") + "/price", body=body)

    def _call(self, method: str, path: str, query: Optional[Dict[str, Any]] = None,
              body: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        key = self._key

        def auth(_raw: bytes) -> Dict[str, str]:
            if not key:
                raise ArabyBotError("No store key: pass store_key (abst_…) or set ARABYBOT_STORE_KEY.", "NO_KEY")
            return {"Authorization": "Bearer " + key}

        return self._t.request(method, "/store_api/v1" + path, query, body, auth)
