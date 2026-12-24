"""The connection to ArabyBot's WhatsApp send API."""

from __future__ import annotations

import hashlib
from typing import Any

from arabybot import ArabyBot, ArabyBotError

from airflow_provider_arabybot._compat import BaseHook


class ArabyBotHook(BaseHook):
    """Talks to ArabyBot with the send key of an Airflow connection.

    The connection's type is ``arabybot`` and its password is the send key, ``abk_...``, from Developer tools in
    ArabyBot's dashboard. ``{"from": "966501234567"}`` in the extra field picks the number to send from, when the key
    has more than one.

    :param arabybot_conn_id: the connection's id.
    """

    conn_name_attr = "arabybot_conn_id"
    default_conn_name = "arabybot_default"
    conn_type = "arabybot"
    hook_name = "ArabyBot"

    def __init__(self, arabybot_conn_id: str = default_conn_name) -> None:
        super().__init__()
        self.arabybot_conn_id = arabybot_conn_id
        self._client: ArabyBot | None = None
        self._from: str | None = None

    @classmethod
    def get_ui_field_behaviour(cls) -> dict[str, Any]:
        return {
            "hidden_fields": ["host", "schema", "login", "port"],
            "relabeling": {"password": "Send key"},
            "placeholders": {"password": "abk_...", "extra": '{"from": "966501234567"}'},
        }

    def get_conn(self) -> ArabyBot:
        """The API client, made once for a hook."""
        if self._client is None:
            connection = self.get_connection(self.arabybot_conn_id)
            extra = connection.extra_dejson
            if not connection.password:
                raise ValueError(f"The connection {self.arabybot_conn_id!r} has no send key in its password field.")
            options = {"base_url": extra["base_url"]} if extra.get("base_url") else {}
            self._client = ArabyBot(send_key=connection.password, **options)
            self._from = extra.get("from")
        return self._client

    def send_template(
        self,
        to: str,
        template: str,
        language: str | None = None,
        variables: list[Any] | None = None,
        header: str | None = None,
        buttons: list[str] | None = None,
        reference: str | None = None,
    ) -> dict[str, Any]:
        """Send an approved template. Works at any time."""
        client = self.get_conn()
        return client.whatsapp.send_template(
            to=to,
            template=template,
            language=language,
            variables=None if variables is None else [str(value) for value in variables],
            header=header,
            buttons=buttons,
            from_=self._from,
            reference=reference,
        )

    def send_text(self, to: str, text: str, reference: str | None = None) -> dict[str, Any]:
        """Send a free text. WhatsApp takes it only within 24 hours of the person's last message to your number."""
        client = self.get_conn()
        return client.whatsapp.send_text(to=to, text=text, from_=self._from, reference=reference)

    def test_connection(self) -> tuple[bool, str]:
        """The Test button of the connection form."""
        try:
            self.get_conn().whatsapp.me()
        except (ArabyBotError, ValueError) as error:
            return False, str(error)
        return True, "The send key works."

    @staticmethod
    def reference(*parts: Any) -> str:
        """A short id that is the same for the same parts, so that a repeated try does not send a second message."""
        text = "\x1f".join("" if part is None else str(part) for part in parts)
        return "airflow-" + hashlib.sha256(text.encode()).hexdigest()[:40]
