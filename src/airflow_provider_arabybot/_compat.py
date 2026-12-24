"""The same classes under Airflow 2 and Airflow 3."""

try:
    from airflow.sdk import BaseHook, BaseNotifier, BaseOperator
except ImportError:  # Airflow 2, and 3.0 for the notifier
    try:
        from airflow.sdk import BaseOperator
        from airflow.sdk.bases.hook import BaseHook
        from airflow.sdk.bases.notifier import BaseNotifier
    except ImportError:
        from airflow.hooks.base import BaseHook
        from airflow.models import BaseOperator
        from airflow.notifications.basenotifier import BaseNotifier

__all__ = ["BaseHook", "BaseNotifier", "BaseOperator"]
