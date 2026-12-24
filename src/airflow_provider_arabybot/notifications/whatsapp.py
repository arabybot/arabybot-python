"""A WhatsApp message when a DAG or a task fails or succeeds."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from arabybot import ArabyBotError

from airflow_provider_arabybot._compat import BaseNotifier
from airflow_provider_arabybot.hooks.arabybot import ArabyBotHook

LONGEST_VARIABLE = 300


def one_line(value: Any, longest: int = LONGEST_VARIABLE) -> str:
    """WhatsApp refuses a template variable that is empty or has line breaks, tabs or long runs of spaces."""
    text = " ".join(str(value).split())
    if len(text) > longest:
        text = text[: longest - 1].rstrip() + "…"
    return text or "-"


class WhatsAppNotifier(BaseNotifier):
    """Send an approved WhatsApp template from ``on_failure_callback`` or ``on_success_callback``.

    An alert usually reaches someone who has not written to your number that day, so it has to be a template.

    :param to: one phone number with its country code, or a list of them.
    :param template: the template's name.
    :param language: the template's language, such as ``ar``.
    :param variables: the values of ``{{1}}``, ``{{2}}`` and so on in the template's body. Each is made one line and
        cut at 300 characters.
    :param arabybot_conn_id: the Airflow connection that holds the send key.
    """

    template_fields: Sequence[str] = ("to", "template", "language", "variables")

    def __init__(
        self,
        *,
        to: str | list[str],
        template: str,
        language: str | None = None,
        variables: list[Any] | None = None,
        arabybot_conn_id: str = ArabyBotHook.default_conn_name,
    ) -> None:
        super().__init__()
        self.to = to
        self.template = template
        self.language = language
        self.variables = variables
        self.arabybot_conn_id = arabybot_conn_id

    def notify(self, context: Any) -> None:
        hook = ArabyBotHook(self.arabybot_conn_id)
        variables = [one_line(value) for value in self.variables or []]
        ti = context.get("ti")
        event = (
            getattr(context.get("dag"), "dag_id", None),
            context.get("run_id"),
            getattr(ti, "task_id", None),
            getattr(ti, "map_index", None),
            getattr(ti, "try_number", None),
            self.template,
            *variables,
        )
        failed = []
        for number in [self.to] if isinstance(self.to, str) else self.to:
            try:
                hook.send_template(
                    to=number,
                    template=self.template,
                    language=self.language,
                    variables=variables or None,
                    reference=hook.reference(*event, number),
                )
            except ArabyBotError as error:  # one wrong number must not keep the alert from the others
                failed.append(f"{str(number)[-4:]}: {error}")
        if failed:
            raise RuntimeError("ArabyBot did not take the alert for the numbers ending in " + "; ".join(failed))
