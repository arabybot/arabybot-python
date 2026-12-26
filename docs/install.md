# Install

You need Python 3.10 or newer, Django 5.2, 6.0 or 6.1, and PostgreSQL 14 or newer or SQLite.

```{literalinclude} pip-install.txt
:language: shell
```

Add the app to your settings. Its place in the list does not matter.

```python
INSTALLED_APPS = [
    # ...
    "arabic_search",
]
```

Then run its migration:

```shell
python manage.py migrate arabic_search
```

On PostgreSQL the migration creates one function in your database, `django_arabic_normalize(text)`. It needs no extension and no
superuser, only the right to create a function in the schema that your tables use. On SQLite the migration creates nothing, because
Django teaches the function to each connection.

## Check that it works

```shell
python manage.py shell -c "from arabic_search import normalize; print(normalize('أحْمَد'))"
```

It prints `احمد`. In a query, use any text field of yours:

```python
Customer.objects.filter(name__arabic__contains="احمد")
```

## Remove it

Take the indexes and constraints that use `Arabic(...)` out of your models first and migrate, so that nothing needs the function any
more. Then:

```shell
python manage.py migrate arabic_search zero
```

and take `arabic_search` out of `INSTALLED_APPS`.
