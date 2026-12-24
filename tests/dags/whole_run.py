"""One message as a task, then a task that fails and has an alert. test_a_whole_run runs it."""

from datetime import datetime

from airflow_provider_arabybot.notifications.whatsapp import WhatsAppNotifier
from airflow_provider_arabybot.operators.whatsapp import WhatsAppTemplateOperator

try:
    from airflow.sdk import DAG
except ImportError:
    from airflow import DAG
try:
    from airflow.providers.standard.operators.python import PythonOperator
except ImportError:
    from airflow.operators.python import PythonOperator


def broken():
    raise ValueError("no rows")


with DAG("whole_run", start_date=datetime(2026, 1, 1), schedule=None, catchup=False) as dag:
    ready = WhatsAppTemplateOperator(
        task_id="ready", to="966501234567", template="report_ready", variables=["{{ dag.dag_id }}"]
    )
    load = PythonOperator(
        task_id="load",
        python_callable=broken,
        on_failure_callback=WhatsAppNotifier(
            to="201001234567", template="pipeline_failed", variables=["{{ dag.dag_id }}", "{{ ti.task_id }}"]
        ),
    )
    ready >> load
