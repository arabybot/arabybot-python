"""One HTTP door for the three APIs. Internal."""

import json
import platform
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, Mapping, Optional, Tuple

from .errors import ArabyBotError

Response = Tuple[int, Dict[str, str], bytes]
HttpCallable = Callable[[str, str, Dict[str, str], Optional[bytes], float], Response]


class TransportError(Exception):
    """Raised by an HTTP callable when no answer arrived."""

    def __init__(self, message: str, timed_out: bool = False) -> None:
        super().__init__(message)
        self.timed_out = timed_out


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]
        return None


_opener = urllib.request.build_opener(_NoRedirect())


def urllib_http(method: str, url: str, headers: Dict[str, str], body: Optional[bytes], timeout: float) -> Response:
    """The default HTTP client: urllib, TLS verified by Python's defaults, no redirects followed."""
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with _opener.open(req, timeout=timeout) as res:
            return res.status, {k.lower(): v for k, v in res.headers.items()}, res.read()
    except urllib.error.HTTPError as e:
        data = e.read() if e.fp is not None else b""
        return e.code, {k.lower(): v for k, v in (e.headers or {}).items()}, data
    except (socket.timeout, TimeoutError) as e:
        raise TransportError(str(e) or "timed out", timed_out=True)
    except urllib.error.URLError as e:
        reason = e.reason
        if isinstance(reason, (socket.timeout, TimeoutError)):
            raise TransportError(str(reason) or "timed out", timed_out=True)
        raise TransportError(str(reason))
    except OSError as e:
        raise TransportError(str(e))


class Transport:
    def __init__(
        self,
        base_url: str,
        timeout: float = 30.0,
        max_retries: int = 2,
        max_retry_wait: int = 60,
        http: Optional[HttpCallable] = None,
        sleep: Optional[Callable[[float], None]] = None,
        app_info: Optional[str] = None,
        version: str = "",
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = max(0.001, float(timeout))
        self.max_retries = max(0, int(max_retries))
        self.max_retry_wait = max(0, int(max_retry_wait))
        self.http = http or urllib_http
        self.sleep = sleep or time.sleep
        self.user_agent = "arabybot-python/{} Python/{}".format(version, platform.python_version()) + (
            " " + app_info if app_info else ""
        )
        if not callable(self.http):
            raise ArabyBotError("The http option must be callable.", "BAD_OPTION")

    def request(
        self,
        method: str,
        path: str,
        query: Optional[Mapping[str, Any]],
        body: Optional[Mapping[str, Any]],
        auth: Callable[[bytes], Dict[str, str]],
        retry_429: bool = True,
        idempotent: Optional[bool] = None,
    ) -> Dict[str, Any]:
        if idempotent is None:
            idempotent = method == "GET"
        url = self.base_url + path
        q = {}
        for k, v in (query or {}).items():
            if v is None or v == "":
                continue
            q[k] = ("true" if v else "false") if isinstance(v, bool) else str(v)
        if q:
            url += "?" + urllib.parse.urlencode(q, quote_via=urllib.parse.quote)

        raw = None  # type: Optional[bytes]
        if body is not None:
            # sent as given: a None is sent as null (e.g. compare_at_price=None clears it)
            raw = json.dumps(dict(body), ensure_ascii=False, separators=(",", ":")).encode("utf-8")

        headers = {"Accept": "application/json", "User-Agent": self.user_agent}
        if raw is not None:
            headers["Content-Type"] = "application/json"
        # a missing key raises here, before anything is sent
        headers.update(auth(raw or b""))

        attempt = 0
        while True:
            try:
                status, res_headers, text = self.http(method, url, headers, raw, self.timeout)
            except TransportError as e:
                if idempotent and attempt < self.max_retries:
                    self.sleep(0.5 * (2 ** attempt))
                    attempt += 1
                    continue
                if e.timed_out:
                    raise ArabyBotError("No answer from ArabyBot within {:g} s.".format(self.timeout), "TIMEOUT")
                raise ArabyBotError("Could not reach ArabyBot: {}".format(e), "NETWORK")

            data = None  # type: Optional[Dict[str, Any]]
            if not text:
                data = {}
            else:
                try:
                    parsed = json.loads(text.decode("utf-8"))
                    data = parsed if isinstance(parsed, dict) else None
                except (ValueError, UnicodeDecodeError):
                    data = None

            failed = (
                status < 200
                or status >= 300
                or data is None
                or data.get("success", True) is False
                or data.get("ok", True) is False
            )
            if not failed:
                return data  # type: ignore[return-value]

            wait = _retry_after(res_headers, data)
            again = attempt < self.max_retries and (
                (status == 429 and retry_429 and (wait is None or wait <= self.max_retry_wait))
                or (idempotent and status in (502, 503, 504))
            )
            if again:
                self.sleep(float(wait) if status == 429 and wait is not None else 0.5 * (2 ** attempt))
                attempt += 1
                continue

            if data is None:
                raise ArabyBotError("ArabyBot answered HTTP {} without JSON.".format(status), "BAD_RESPONSE", status, wait)

            code = data.get("error_code", data.get("error", "HTTP_{}".format(status)))
            message = data.get("message_en", data.get("message", "ArabyBot answered HTTP {}.".format(status)))
            attempts = data.get("attempts_remaining")
            raise ArabyBotError(
                message if isinstance(message, str) else "ArabyBot answered HTTP {}.".format(status),
                str(code) if isinstance(code, (str, int, float)) else "HTTP_{}".format(status),
                status,
                wait,
                int(attempts) if isinstance(attempts, (int, float)) and not isinstance(attempts, bool) else None,
                data,
            )


def _retry_after(headers: Mapping[str, str], data: Optional[Mapping[str, Any]]) -> Optional[int]:
    if data is not None:
        v = data.get("retry_after")
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            return int(v)
        if isinstance(v, str) and v.isdigit():
            return int(v)
    for name, value in (headers or {}).items():
        if name.lower() == "retry-after" and str(value).strip().isdigit():
            return int(str(value).strip())
    return None
