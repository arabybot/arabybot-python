# Install

You need Python 3.10 or newer, Django 5.2, 6.0 or 6.1, and PostgreSQL 14 or newer or SQLite.

% fresh
```{literalinclude} pip-install.txt
:language: shell
```

Add the app to your settings. Its place in the list does not matter.

% run: bash $TRY/new_project.sh shop people
% cd: shop
% skip: the trial project has it already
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

```console
$ python manage.py shell -v 0 -c "from arabic_search import normalize; print(normalize('أحْمَد'))"
احمد
```

In a query, use any text field of yours:

% skip: a fragment
```python
Customer.objects.filter(name__arabic__contains="احمد")
```

## Remove it

If no migration of yours names `arabic_search`, take the lookups out of your code, run `python manage.py migrate arabic_search zero`, and
take the app out of `INSTALLED_APPS`.

:::{warning}
If you followed the pages about [an index](howto/postgresql-index.md) or [a constraint](howto/unique.md), one of your own migrations
depends on `arabic_search`. Then `migrate arabic_search zero` reverses that migration too, and if it was the one that created a table, the
table goes with its rows. `python manage.py migrate arabic_search zero --plan` shows what would happen without doing it.
:::

In that case take the index or the constraint out of your model, run `makemigrations` and `migrate`, and leave the app installed. It does
nothing on its own.
