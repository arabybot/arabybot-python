from django.apps import AppConfig
from django.db.backends.signals import connection_created
from django.db.models import CharField, TextField


def teach_sqlite(connection, **_):
    """SQLite has no stored functions, so each connection learns this one."""
    if connection.vendor == "sqlite":
        from arabic_search.sql import NAME  # noqa: PLC0415
        from arabic_search.text import normalize  # noqa: PLC0415

        connection.connection.create_function(NAME, 1, normalize, deterministic=True)


class ArabicSearchConfig(AppConfig):
    name = "arabic_search"
    verbose_name = "Arabic search"

    def ready(self):
        from arabic_search.lookups import Arabic  # noqa: PLC0415

        CharField.register_lookup(Arabic)
        TextField.register_lookup(Arabic)
        connection_created.connect(teach_sqlite, dispatch_uid="arabic_search")
