import logging
import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fake_arabybot import start
from snakemake_interface_common.exceptions import WorkflowError
from snakemake_interface_logger_plugins.common import LogEvent
from snakemake_interface_logger_plugins.registry import LoggerPluginRegistry

from snakemake_logger_plugin_arabybot import LogHandler, LogHandlerSettings, duration, one_line

try:
    from snakemake_interface_logger_plugins.tests import TestLogHandlerBase
except ImportError:  # the interface of Snakemake 9.0 has no such checks
    TestLogHandlerBase = object


@pytest.fixture
def api(monkeypatch):
    server = start()
    monkeypatch.setenv("ARABYBOT_BASE_URL", f"http://127.0.0.1:{server.server_port}")
    yield server
    server.shutdown()
    server.server_close()


def settings(**changes):
    values = {"to": ["+966 50 123 4567"], "template": "workflow_done", "api_key": "abk_test", "name": "rna-seq"}
    return LogHandlerSettings(**(values | changes))


def handler(dryrun=False, **changes):
    return LogHandler(SimpleNamespace(dryrun=dryrun), settings(**changes))


def log(h, event, msg="", level=logging.INFO, **extra):
    record = logging.LogRecord("snakemake", level, "x.py", 1, msg, (), None)
    record.event = event
    record.__dict__.update(extra)
    h.handle(record)


class TestInterface(TestLogHandlerBase):
    """The checks that Snakemake's interface brings for every logger plugin."""

    __test__ = TestLogHandlerBase is not object

    def get_log_handler_cls(self):
        return LogHandler

    def get_log_handler_settings(self):
        return settings(on="failure")


def test_a_finished_run(api):
    h = handler()
    log(h, LogEvent.RUN_INFO, stats={"total": 3, "all": 1, "align": 2})
    log(h, LogEvent.PROGRESS, done=3, total=3)
    h.close()
    h.close()
    assert len(api.seen) == 1
    sent = api.seen[0]
    assert sent["path"] == "/api/v1/messages/template"
    assert sent["key"] == "Bearer abk_test"
    assert sent["body"]["to"] == "966501234567"
    assert sent["body"]["variables"] == ["rna-seq", "finished", "3 of 3", "0 s"]
    assert "language" not in sent["body"] and "from" not in sent["body"]


def test_a_failed_run_with_every_field(api):
    h = handler(variables=["name", "result", "jobs", "failed", "error", "host"], language="en", sender="201001234567")
    log(h, LogEvent.RUN_INFO, stats={"total": 5})
    log(h, LogEvent.PROGRESS, done=2, total=5)
    log(h, LogEvent.JOB_ERROR, level=logging.ERROR, rule_name="align", jobid=3)
    log(h, LogEvent.JOB_ERROR, level=logging.ERROR, rule_name="align", jobid=4)
    log(h, LogEvent.JOB_ERROR, level=logging.ERROR, rule_name="call", jobid=5)
    log(h, LogEvent.JOB_ERROR, level=logging.ERROR, rule_name="call", jobid=5)
    log(h, LogEvent.JOB_ERROR, level=logging.ERROR, rule_name="sort", jobid=6)
    log(h, LogEvent.JOB_FINISHED, job_id=6)
    log(h, LogEvent.ERROR, "WorkflowError:\n  At least one job   did not complete.", level=logging.ERROR)
    log(h, LogEvent.ERROR, "a later one", level=logging.ERROR)
    h.close()
    body = api.seen[0]["body"]
    assert body["variables"][:5] == [
        "rna-seq", "failed", "2 of 5", "align (2 jobs), call", "WorkflowError: At least one job did not complete.",
    ]  # fmt: skip
    assert body["variables"][5]
    assert (body["language"], body["from"]) == ("en", "201001234567")


def test_every_number_once_and_with_its_own_reference(api):
    h = handler(to=["966501234567", "+966501234567", "201001234567"])
    log(h, LogEvent.PROGRESS, done=1, total=1)
    h.close()
    assert [s["body"]["to"] for s in api.seen] == ["966501234567", "201001234567"]
    assert len({s["body"]["reference"] for s in api.seen}) == 2
    assert all(len(s["body"]["reference"]) <= 100 for s in api.seen)


def test_an_empty_field_becomes_a_dash(api):
    h = handler(variables=["failed", "error"])
    log(h, LogEvent.PROGRESS, done=1, total=1)
    h.close()
    assert api.seen[0]["body"]["variables"] == ["-", "-"]


@pytest.mark.parametrize(
    ("on", "failed", "messages"),
    [
        ("always", True, 1),
        ("always", False, 1),
        ("failure", True, 1),
        ("failure", False, 0),
        ("success", True, 0),
        ("success", False, 1),
    ],
)
def test_on(api, on, failed, messages):
    h = handler(on=on)
    log(h, LogEvent.PROGRESS, done=1, total=1)
    if failed:
        log(h, LogEvent.ERROR, "no", level=logging.ERROR)
    h.close()
    assert len(api.seen) == messages


def test_no_message_for_a_dry_run_nothing_to_do_or_a_short_run(api):
    for h in (handler(dryrun=True), handler(min_minutes=1)):
        log(h, LogEvent.RUN_INFO, stats={"total": 3})
        h.close()
    handler().close()
    assert api.seen == []


def test_a_long_run_passes_the_limit(api):
    h = handler(min_minutes=60)
    h._start -= 3 * 3600 + 12 * 60
    log(h, LogEvent.PROGRESS, done=1, total=1)
    h.close()
    assert api.seen[0]["body"]["variables"][3] == "3 h 12 min"


def test_a_refused_message_is_told_and_changes_nothing(api, capsys):
    h = handler(template="not_approved", to=["966501234567", "201001234567"])
    log(h, LogEvent.PROGRESS, done=1, total=1)
    h.close()
    err = capsys.readouterr().err
    assert err.count("The template is not approved. (TEMPLATE_NOT_APPROVED)") == 2
    assert "966501234567" not in err and "abk_test" not in err


def test_nobody_answers(monkeypatch, capsys):
    monkeypatch.setenv("ARABYBOT_BASE_URL", "http://127.0.0.1:9")
    h = handler()
    log(h, LogEvent.PROGRESS, done=1, total=1)
    h.close()
    assert "no message to" in capsys.readouterr().err


@pytest.mark.parametrize(
    ("changes", "text"),
    [
        ({"to": ["0501234567"]}, "country code"),
        ({"to": ["someone"]}, "country code"),
        ({"on": "never"}, "on: never"),
        ({"variables": ["colour"]}, "colour"),
    ],
)
def test_wrong_settings_stop_the_run_before_it_starts(changes, text):
    with pytest.raises(WorkflowError, match=text):
        handler(**changes)


def test_texts():
    assert [duration(s) for s in (0, 59.9, 60, 3599, 3600, 86400, 180000)] == [
        "0 s", "59 s", "1 min", "59 min", "1 h 0 min", "1 d 0 h", "2 d 2 h",
    ]  # fmt: skip
    assert one_line("a\n\tb    c") == "a b c"
    assert len(one_line("x" * 999)) == 300


def test_registry():
    registry = LoggerPluginRegistry()
    registry.collect_plugins()
    assert "arabybot" in registry.plugins


# The rest runs the real snakemake command.

SNAKEFILE = """
rule all:
    input: "a.txt", "b.txt"

rule good:
    output: "a.txt"
    shell: "echo a > {output}"

rule maybe:
    output: "b.txt"
    shell: "%s"
"""


def snakemake(folder: Path, api, *args, second="echo b > {output}", key="abk_env", snakefile=SNAKEFILE):
    (folder / "Snakefile").write_text(snakefile.replace("%s", second))
    env = os.environ | {"ARABYBOT_BASE_URL": f"http://127.0.0.1:{api.server_port}"}
    env.pop("SNAKEMAKE_LOGGER_ARABYBOT_API_KEY", None)
    if key:
        env["SNAKEMAKE_LOGGER_ARABYBOT_API_KEY"] = key
    command = [sys.executable, "-m", "snakemake", "--cores", "2", "--logger", "arabybot", *args]
    return subprocess.run(command, cwd=folder, env=env, capture_output=True, text=True, timeout=240, check=False)


ARGS = ("--logger-arabybot-to", "966501234567", "201001234567", "--logger-arabybot-template", "workflow_done")


def test_snakemake_finishes(tmp_path, api):
    folder = tmp_path / "rna-seq"
    folder.mkdir()
    run = snakemake(folder, api, *ARGS)
    assert run.returncode == 0, run.stderr
    assert "3 of 3 steps (100%) done" in run.stderr
    assert "message to …4567 accepted" in run.stderr
    assert [s["body"]["to"] for s in api.seen] == ["966501234567", "201001234567"]
    assert {s["key"] for s in api.seen} == {"Bearer abk_env"}
    assert api.seen[0]["body"]["variables"][:3] == ["rna-seq", "finished", "3 of 3"]

    again = snakemake(folder, api, *ARGS)
    assert "Nothing to be done" in again.stderr + again.stdout
    assert len(api.seen) == 2


def test_snakemake_fails(tmp_path, api):
    fields = ("--logger-arabybot-variables", "result", "jobs", "failed", "error")
    run = snakemake(tmp_path, api, *ARGS, "--keep-going", *fields, second="exit 3")
    assert run.returncode == 1
    assert len(api.seen) == 2
    result, jobs, failed, error = api.seen[0]["body"]["variables"]
    assert (result, jobs, failed) == ("failed", "1 of 3", "maybe")
    assert error != "-"


def test_snakemake_job_that_works_the_second_time(tmp_path, api):
    second = "test -e tried && echo b > {output} || (touch tried; exit 3)"
    fields = ("--logger-arabybot-variables", "result", "jobs", "failed", "error")
    run = snakemake(tmp_path, api, *ARGS, "--retries", "1", *fields, second=second)
    assert run.returncode == 0, run.stderr
    assert "Error in rule maybe" in run.stderr
    assert [s["body"]["variables"] for s in api.seen] == [["finished", "3 of 3", "-", "-"]] * 2


def test_snakemake_quiet(tmp_path, api):
    run = snakemake(tmp_path, api, *ARGS, "--quiet", "all")
    assert run.returncode == 0, run.stderr
    assert [s["body"]["variables"][1:3] for s in api.seen] == [["finished", "3 of 3"]] * 2


RUN_RULE = """
rule all:
    input: "b.txt"

rule b:
    output: "b.txt"
    run:
        open(output[0], "w").write("b")
"""


def test_snakemake_starts_itself_again_for_a_run_rule(tmp_path, api):
    """Only the outer run may send."""
    run = snakemake(tmp_path, api, *ARGS, snakefile=RUN_RULE)
    assert run.returncode == 0, run.stderr
    assert [s["body"]["variables"][2] for s in api.seen] == ["2 of 2"] * 2


def test_snakemake_dry_run_and_a_broken_snakefile(tmp_path, api):
    assert snakemake(tmp_path, api, *ARGS, "-n").returncode == 0
    assert api.seen == []
    (tmp_path / "x").mkdir()
    run = snakemake(tmp_path / "x", api, *ARGS, "--logger-arabybot-variables", "result", "error", second='" + nothing + "')
    assert run.returncode == 1
    assert api.seen[0]["body"]["variables"][0] == "failed"
    assert "NameError" in api.seen[0]["body"]["variables"][1] or "nothing" in api.seen[0]["body"]["variables"][1]


def test_snakemake_without_a_key_or_a_template(tmp_path, api):
    no_key = snakemake(tmp_path, api, *ARGS, key="")
    assert no_key.returncode != 0 and "api-key" in (no_key.stderr + no_key.stdout).replace("_", "-").lower()
    no_template = snakemake(tmp_path, api, *ARGS[:3])
    assert no_template.returncode != 0 and "template" in no_template.stderr
    assert not (tmp_path / "a.txt").exists()
    assert api.seen == []
