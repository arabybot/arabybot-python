"""Sends one WhatsApp message through ArabyBot when a Snakemake workflow has finished or failed."""

# No "from __future__ import annotations" here: Snakemake reads the types of the settings to build its command line.
import os
import socket
import sys
import time
import uuid
from collections import Counter
from dataclasses import dataclass, field
from logging import LogRecord
from pathlib import Path
from typing import List, Optional

from arabybot import ArabyBot, ArabyBotError
from snakemake_interface_common.exceptions import WorkflowError
from snakemake_interface_logger_plugins.base import LogHandlerBase
from snakemake_interface_logger_plugins.common import LogEvent
from snakemake_interface_logger_plugins.settings import LogHandlerSettingsBase

__all__ = ["LogHandler", "LogHandlerSettings"]

ON = ("always", "success", "failure")
FIELDS = ("name", "result", "jobs", "duration", "failed", "error", "host")
DEFAULT_FIELDS = ("name", "result", "jobs", "duration")
LONGEST = 300


@dataclass
class LogHandlerSettings(LogHandlerSettingsBase):
    # Not Optional: Snakemake takes the first type argument as the type of the items.
    to: List[str] = field(
        default=None,
        metadata={
            "help": "WhatsApp numbers that get the message, with the country code and without + or 00, "
            "e.g. 966501234567 201001234567.",
            "nargs": "+",
            "required": True,
        },
    )
    template: Optional[str] = field(
        default=None,
        metadata={"help": "Name of the approved WhatsApp template to send.", "required": True},
    )
    api_key: Optional[str] = field(
        default=None,
        metadata={
            "help": "ArabyBot send key (abk_...). Give it as an environment variable, not on the command line.",
            "env_var": True,
            "required": True,
        },
    )
    language: Optional[str] = field(
        default=None,
        metadata={"help": "Language of the template, e.g. en or ar. Only needed if it exists in more than one."},
    )
    variables: List[str] = field(
        default=None,
        metadata={
            "help": "What fills the template's {{1}}, {{2}}, ... in this order. Possible: "
            + ", ".join(FIELDS)
            + ". Default: "
            + " ".join(DEFAULT_FIELDS)
            + ".",
            "nargs": "+",
        },
    )
    on: Optional[str] = field(
        default="always",
        metadata={"help": "When to send: always, success or failure."},
    )
    min_minutes: Optional[float] = field(
        default=0,
        metadata={"help": "Send nothing if the run was over in less than this many minutes."},
    )
    name: Optional[str] = field(
        default=None,
        metadata={"help": "Name of the workflow in the message. Default: the name of the working directory."},
    )
    sender: Optional[str] = field(
        default=None,
        metadata={"help": "Your WhatsApp number to send from, if the key can use more than one."},
    )


def one_line(text: object) -> str:
    """WhatsApp refuses a variable that is empty or has line breaks, tabs or long runs of spaces."""
    line = " ".join(str(text).split())
    if len(line) > LONGEST:
        line = line[: LONGEST - 1].rstrip() + "\u2026"
    return line or "-"


def duration(seconds: float) -> str:
    seconds = int(seconds)
    if seconds < 60:
        return f"{seconds} s"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes} min"
    hours, minutes = divmod(minutes, 60)
    if hours < 24:
        return f"{hours} h {minutes} min"
    days, hours = divmod(hours, 24)
    return f"{days} d {hours} h"


class LogHandler(LogHandlerBase):
    def __post_init__(self) -> None:
        s = self.settings
        self._variables = tuple(s.variables or DEFAULT_FIELDS)
        unknown = [v for v in self._variables if v not in FIELDS]
        if unknown:
            raise WorkflowError(f"--logger-arabybot-variables: {', '.join(unknown)} is not known. Possible: {', '.join(FIELDS)}.")
        if s.on not in ON:
            raise WorkflowError(f"--logger-arabybot-on: {s.on} is not known. Possible: {', '.join(ON)}.")
        self._to = list(dict.fromkeys(self._digits(n) for n in s.to))

        self._run = uuid.uuid4().hex
        self._start = time.monotonic()
        self._name = s.name or Path(os.getcwd()).name or "workflow"
        self._total = 0
        self._done = 0
        self._failed: dict[object, str] = {}  # id of the job: name of its rule
        self._error = ""
        self._closed = False

    @staticmethod
    def _digits(number: str) -> str:
        digits = "".join(c for c in str(number) if c not in " +-().")
        if not (digits.isascii() and digits.isdigit() and 8 <= len(digits) <= 15) or digits.startswith("0"):
            raise WorkflowError(f"--logger-arabybot-to: {number} is not a number with its country code, e.g. 966501234567.")
        return digits

    @property
    def writes_to_stream(self) -> bool:
        return False

    @property
    def writes_to_file(self) -> bool:
        return False

    @property
    def has_filter(self) -> bool:
        # Snakemake's own filter would hide progress and errors from this plugin under --quiet.
        return True

    @property
    def has_formatter(self) -> bool:
        return True

    @property
    def needs_rulegraph(self) -> bool:
        return False

    def emit(self, record: LogRecord) -> None:
        event = getattr(record, "event", None)
        if event == LogEvent.RUN_INFO:
            stats = getattr(record, "stats", None) or {}
            self._total = stats.get("total", self._total)
        elif event == LogEvent.PROGRESS:
            self._done, self._total = record.done, record.total
            if self._done == self._total and not self._failed:
                self._error = ""  # of a job that worked in the end; an error after this point counts again
        elif event == LogEvent.JOB_ERROR:
            self._failed[getattr(record, "jobid", None)] = getattr(record, "rule_name", None) or "unknown rule"
        elif event == LogEvent.JOB_FINISHED:
            self._failed.pop(getattr(record, "job_id", None), None)  # it failed before and worked with --retries
        elif event == LogEvent.ERROR:
            self._error = self._error or one_line(record.getMessage())

    def close(self) -> None:
        # Snakemake closes the handler at the end of a run; Python closes it once more at exit.
        if not self._closed:
            self._closed = True
            self._finish()
        super().close()

    def _finish(self) -> None:
        if self.common_settings.dryrun:
            return
        failure = bool(self._failed or self._error)
        if not failure and not self._total:
            return  # nothing to be done
        if self.settings.on == ("success" if failure else "failure"):
            return
        seconds = time.monotonic() - self._start
        if seconds < (self.settings.min_minutes or 0) * 60:
            return

        values = {
            "name": self._name,
            "result": "failed" if failure else "finished",
            "jobs": f"{self._done} of {self._total}",
            "duration": duration(seconds),
            "failed": ", ".join(r if n == 1 else f"{r} ({n} jobs)" for r, n in Counter(self._failed.values()).items()),
            "error": self._error,
            "host": socket.gethostname(),
        }
        variables = [one_line(values[v]) for v in self._variables]
        self._send(variables)

    def _send(self, variables: List[str]) -> None:
        # Snakemake ignores errors in close(), so they are written to stderr here. The run's result stays as it is.
        s = self.settings
        client = ArabyBot(send_key=s.api_key, timeout=20, app_info="snakemake-logger-plugin-arabybot", **self._client_options())
        for number in self._to:
            try:
                client.whatsapp.send_template(
                    number,
                    s.template,
                    language=s.language,
                    variables=variables,
                    from_=s.sender,
                    reference=f"snakemake-{self._run}-{number}",
                )
            except ArabyBotError as e:
                print(f"ArabyBot: no message to …{number[-4:]}: {e.message} ({e.code})", file=sys.stderr)
            else:
                print(f"ArabyBot: message to …{number[-4:]} accepted.", file=sys.stderr)

    @staticmethod
    def _client_options() -> dict:
        base_url = os.environ.get("ARABYBOT_BASE_URL")  # for tests
        return {"base_url": base_url} if base_url else {}
