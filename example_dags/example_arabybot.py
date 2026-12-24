"""Send a WhatsApp message when a report is ready, and another when the DAG fails."""

from datetime import datetime

from airflow_provider_arabybot.notifications.whatsapp import WhatsAppNotifier
from airflow_provider_arabybot.operators.whatsapp import WhatsAppTemplateOperator

try:
    from airflow.sdk import DAG
except ImportError:  # Airflow 2
    from airflow import DAG

with DAG(
    dag_id="example_arabybot",
    start_date=datetime(2026, 1, 1),
    schedule=None,
    catchup=False,
    on_failure_callback=WhatsAppNotifier(
        to=["966501234567", "201001234567"],
        template="pipeline_failed",
        language="en",
        variables=["{{ dag.dag_id }}", "{{ run_id }}"],
    ),
):
    WhatsAppTemplateOperator(
        task_id="report_is_ready",
        to="966501234567",
        template="report_ready",
        language="en",
        variables=["{{ ds }}"],
    )
