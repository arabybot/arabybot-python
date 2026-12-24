from datetime import datetime
from types import SimpleNamespace

import pytest
from arabybot import ArabyBotError

from airflow_provider_arabybot import __version__, get_provider_info
from airflow_provider_arabybot.hooks.arabybot import ArabyBotHook
from airflow_provider_arabybot.notifications.whatsapp import WhatsAppNotifier, one_line
from airflow_provider_arabybot.operators.whatsapp import WhatsAppTemplateOperator, WhatsAppTextOperator

try:
    from airflow.sdk import DAG
except ImportError:
    from airflow import DAG

START = datetime(2026, 1, 1)


def context(**more):
    ti = SimpleNamespace(dag_id="sales", run_id="manual__1", task_id="load", map_index=-1, try_number=1)
    return {"ti": ti, "run_id": ti.run_id, "dag": SimpleNamespace(dag_id="sales"), **more}


def test_template_is_sent_with_the_connection(arabybot):
    task = WhatsAppTemplateOperator(
        task_id="load", to="966501234567", template="report_ready", language="ar", variables=["sales", 42]
    )
    assert task.execute(context()) == 9000
    (message,) = arabybot.sent
    assert message.pop("reference").startswith("airflow-")
    assert message == {
        "to": "966501234567",
        "template": "report_ready",
        "language": "ar",
        "variables": ["sales", "42"],
        "from": "966500000000",
    }


def test_a_second_try_is_not_a_second_message(arabybot):
    task = WhatsAppTextOperator(task_id="load", to="966501234567", text="Ready")
    first = context()
    second = context()
    second["ti"].try_number = 2
    assert task.execute(first) == task.execute(second)
    assert len(arabybot.sent) == 2
    assert len(arabybot.references) == 1


def test_mapped_tasks_and_other_runs_are_other_messages(arabybot):
    task = WhatsAppTextOperator(task_id="load", to="966501234567", text="Ready")
    for change in ({}, {"map_index": 1}, {"run_id": "manual__2"}):
        one = context()
        vars(one["ti"]).update(change)
        task.execute(one)
    assert len(arabybot.references) == 3


def test_own_reference_wins(arabybot):
    WhatsAppTextOperator(task_id="load", to="966501234567", text="Ready", reference="report-7").execute(context())
    assert arabybot.sent[0]["reference"] == "report-7"


def test_a_wrong_key_fails_the_task(arabybot):
    task = WhatsAppTextOperator(task_id="load", to="966501234567", text="Ready", arabybot_conn_id="wrong_key")
    with pytest.raises(ArabyBotError, match="key is wrong"):
        task.execute(context())


def test_connection_button(arabybot):
    assert ArabyBotHook().test_connection() == (True, "The send key works.")
    assert ArabyBotHook("wrong_key").test_connection() == (False, "The key is wrong.")
    works, message = ArabyBotHook("no_key").test_connection()
    assert not works and "no send key" in message


def test_notifier_renders_and_reaches_everyone_it_can(arabybot):
    arabybot.refused.add("12")
    notifier = WhatsAppNotifier(
        to=["966501234567", "12", "201001234567"],
        template="pipeline_failed",
        variables=["{{ reason }}", ""],
    )
    with DAG("sales", start_date=START, schedule=None) as dag:
        pass
    values = context(dag=dag, reason="line one\n\tline   two")
    values["ti"] = SimpleNamespace(task_id="load", map_index=-1, try_number=1)
    notifier.render_template_fields(values)
    with pytest.raises(RuntimeError, match="ending in 12: Not a phone number."):
        notifier.notify(values)
    assert [m["to"] for m in arabybot.sent] == ["966501234567", "12", "201001234567"]
    assert arabybot.sent[0]["variables"] == ["line one line two", "-"]
    assert len({m["reference"] for m in arabybot.sent}) == 3


def test_one_line():
    assert one_line("a\nb\tc    d") == "a b c d"
    assert one_line(None) == "None"
    assert one_line("") == "-"
    assert len(one_line("x" * 900)) == 300


def test_a_whole_run(arabybot):
    """Airflow itself runs the DAG: templates are rendered, and the callback of a failure sends its message."""

    def broken():
        raise ValueError("no rows")

    try:
        from airflow.providers.standard.operators.python import PythonOperator
    except ImportError:
        from airflow.operators.python import PythonOperator

    alert = WhatsAppNotifier(
        to="201001234567", template="pipeline_failed", variables=["{{ dag.dag_id }}", "{{ ti.task_id }}"]
    )
    with DAG("whole_run", start_date=START, schedule=None, catchup=False) as dag:
        ready = WhatsAppTemplateOperator(
            task_id="ready", to="966501234567", template="report_ready", variables=["{{ dag.dag_id }}"]
        )
        ready >> PythonOperator(task_id="load", python_callable=broken, on_failure_callback=alert)
    run = dag.test()
    assert str(getattr(run.state, "value", run.state)) == "failed"
    assert [(m["to"], m["variables"]) for m in arabybot.sent] == [
        ("966501234567", ["whole_run"]),
        ("201001234567", ["whole_run", "load"]),
    ]


def test_airflow_finds_the_provider():
    from airflow.providers_manager import ProvidersManager

    manager = ProvidersManager()
    assert manager.providers["airflow-provider-arabybot"].version == __version__
    hook = manager.hooks["arabybot"]
    assert hook.hook_name == "ArabyBot"
    assert hook.connection_id_attribute_name == "arabybot_conn_id"
    assert get_provider_info()["versions"][0] == __version__


def test_example_dag_loads():
    import importlib.util
    import pathlib

    path = pathlib.Path(__file__).parent.parent / "example_dags" / "example_arabybot.py"
    spec = importlib.util.spec_from_file_location("example_arabybot", path)
    spec.loader.exec_module(importlib.util.module_from_spec(spec))
