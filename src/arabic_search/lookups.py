from django.db import NotSupportedError
from django.db.models import TextField, Transform

from arabic_search.sql import NAME


class Arabic(Transform):
    """``filter(name__arabic__contains="احمد")`` finds أحمد, and the other way round."""

    lookup_name = "arabic"
    function = NAME
    output_field = TextField()
    bilateral = True  # what is searched for gets the same spelling as the column

    def as_mysql(self, compiler, connection, **extra_context):  # noqa: ARG002
        msg = "django-arabic-search works on PostgreSQL and SQLite."
        raise NotSupportedError(msg)

    as_oracle = as_mysql
