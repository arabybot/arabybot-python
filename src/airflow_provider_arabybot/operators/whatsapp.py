"""Tasks that send a WhatsApp message."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any, ClassVar

from airflow_provider_arabybot._compat import BaseOperator
from airflow_provider_arabybot.hooks.arabybot import ArabyBotHook


class _WhatsAppOperator(BaseOperator):
    ui_color = "#e3f7ef"

    def __init__(
        self,
        *,
        to: str,
        reference: str | None = None,
        arabybot_conn_id: str = ArabyBotHook.default_conn_name,
        **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self.to = to
        self.reference = reference
        self.arabybot_conn_id = arabybot_conn_id

    def _reference(self, context: Any) -> str:
        """The caller's reference, or one that stays the same when Airflow tries the task again."""
        if self.reference:
            return self.reference
        ti = context["ti"]
        return ArabyBotHook.reference(ti.dag_id, ti.run_id, ti.task_id, getattr(ti, "map_index", -1), self.to)

    def _send(self, hook: ArabyBotHook, reference: str) -> dict[str, Any]:
        raise NotImplementedError

    def execute(self, context: Any) -> int:
        answer = self._send(ArabyBotHook(self.arabybot_conn_id), self._reference(context))
        if answer.get("duplicate"):
            self.log.info("ArabyBot already has this message as number %s, so it was not sent again.", answer["id"])
        else:
            self.log.info("ArabyBot took the message as number %s.", answer["id"])
        return answer["id"]


class WhatsAppTemplateOperator(_WhatsAppOperator):
    """Send an approved WhatsApp template. This is the kind that works at any time.

    The task returns ArabyBot's number for the message. When Airflow tries the task again, ArabyBot recognises the
    message and does not send it twice.

    :param to: the phone number with its country code, such as ``966501234567``.
    :param template: the template's name.
    :param language: the template's language, such as ``ar``.
    :param variables: the values of ``{{1}}``, ``{{2}}`` and so on in the template's body.
    :param header: the header's variable, or the address of its picture, video or file.
    :param buttons: the variable parts of the buttons' addresses.
    :param reference: your own id for the message, up to 100 characters.
    :param arabybot_conn_id: the Airflow connection that holds the send key.
    """

    template_fields: Sequence[str] = ("to", "template", "language", "variables", "header", "buttons", "reference")
    template_fields_renderers: ClassVar[dict[str, str]] = {"variables": "json", "buttons": "json"}

    def __init__(
        self,
        *,
        template: str,
        language: str | None = None,
        variables: list[Any] | None = None,
        header: str | None = None,
        buttons: list[str] | None = None,
        **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self.template = template
        self.language = language
        self.variables = variables
        self.header = header
        self.buttons = buttons

    def _send(self, hook: ArabyBotHook, reference: str) -> dict[str, Any]:
        return hook.send_template(
            to=self.to,
            template=self.template,
            language=self.language,
            variables=self.variables,
            header=self.header,
            buttons=self.buttons,
            reference=reference,
        )


class WhatsAppTextOperator(_WhatsAppOperator):
    """Send a free text. WhatsApp takes it only within 24 hours of the person's last message to your number.

    :param to: the phone number with its country code, such as ``966501234567``.
    :param text: the message.
    :param reference: your own id for the message, up to 100 characters.
    :param arabybot_conn_id: the Airflow connection that holds the send key.
    """

    template_fields: Sequence[str] = ("to", "text", "reference")

    def __init__(self, *, text: str, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self.text = text

    def _send(self, hook: ArabyBotHook, reference: str) -> dict[str, Any]:
        return hook.send_text(to=self.to, text=self.text, reference=reference)
