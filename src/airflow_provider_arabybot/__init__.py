"""WhatsApp messages from Apache Airflow through ArabyBot."""

__version__ = "1.0.0"


def get_provider_info() -> dict:
    """What Airflow reads through the ``apache_airflow_provider`` entry point."""
    return {
        "package-name": "airflow-provider-arabybot",
        "name": "ArabyBot",
        "description": "Send WhatsApp messages from a DAG, or when one fails, over the official WhatsApp Business API.",
        "versions": [__version__],
        "integrations": [
            {
                "integration-name": "ArabyBot",
                "external-doc-url": "https://arabybot.com/integrations/airflow",
                "tags": ["service"],
            }
        ],
        "hooks": [
            {
                "integration-name": "ArabyBot",
                "python-modules": ["airflow_provider_arabybot.hooks.arabybot"],
            }
        ],
        "operators": [
            {
                "integration-name": "ArabyBot",
                "python-modules": ["airflow_provider_arabybot.operators.whatsapp"],
            }
        ],
        "notifications": ["airflow_provider_arabybot.notifications.whatsapp.WhatsAppNotifier"],
        "connection-types": [
            {
                "connection-type": "arabybot",
                "hook-class-name": "airflow_provider_arabybot.hooks.arabybot.ArabyBotHook",
                "hook-name": "ArabyBot",
                "ui-field-behaviour": {
                    "hidden-fields": ["host", "schema", "login", "port"],
                    "relabeling": {"password": "Send key"},
                    "placeholders": {
                        "password": "abk_...",
                        "extra": '{"from": "966501234567"}',
                    },
                },
            }
        ],
    }
