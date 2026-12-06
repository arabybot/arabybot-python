"""The one exception the SDK raises."""

from typing import Any, Dict, Optional


class ArabyBotError(Exception):
    """Every failure: an answer from ArabyBot that is not a success, a request that could not be made, or a key that
    was not given.

    Attributes:
        status: the HTTP status (0 when no answer arrived).
        code: ArabyBot's error code, e.g. ``INVALID_KEY``, ``TEMPLATE_NOT_APPROVED``, ``invalid_code``.
        message: a readable explanation.
        retry_after: seconds to wait before trying again, when ArabyBot said so.
        attempts_remaining: verification codes only, the tries left after a wrong code.
        body: the parsed answer, as ArabyBot sent it.
    """

    def __init__(
        self,
        message: str,
        code: str = "ERROR",
        status: int = 0,
        retry_after: Optional[int] = None,
        attempts_remaining: Optional[int] = None,
        body: Optional[Dict[str, Any]] = None,
    ) -> None:
        super().__init__(message or code)
        self.message = message or code
        self.code = code
        self.status = status
        self.retry_after = retry_after
        self.attempts_remaining = attempts_remaining
        self.body = body

    def __repr__(self) -> str:
        return "ArabyBotError(code={!r}, status={!r}, message={!r})".format(self.code, self.status, self.message)
