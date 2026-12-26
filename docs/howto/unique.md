# A name that may exist only once

% fresh
% run: bash $TRY/new_project.sh shop catalog
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

`unique=True` lets `الأحذية` and `الاحذيه` stand side by side, because the two are different texts. A shop ends up with the same
category twice. This page finds such pairs and then forbids them.

```{code-block} python
:caption: catalog/models.py

from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=80)

    def __str__(self):
        return self.name
```

% run: python manage.py makemigrations catalog && python manage.py migrate

## Find the pairs that are there already

`Arabic("name")` is an expression, so it can be used wherever Django takes one. Group by it and count:

```pycon
>>> from django.db.models import Count
>>> from arabic_search.lookups import Arabic
>>> from catalog.models import Category
>>> _ = Category.objects.bulk_create(Category(name=n) for n in ["الأحذية", "الاحذيه", "الحقائب", "الساعات"])
>>> one_spelling = Category.objects.annotate(plain=Arabic("name"))
>>> for row in one_spelling.values("plain").annotate(times=Count("pk")).filter(times__gt=1):
...     print(row["times"], [c.name for c in one_spelling.filter(plain=row["plain"]).order_by("pk")])
2 ['الأحذية', 'الاحذيه']
```

Decide by hand which one stays. Here the second goes:

```pycon
>>> _ = Category.objects.filter(name="الاحذيه").delete()
```

## Forbid new ones

```{code-block} python
:caption: catalog/models.py

from arabic_search.lookups import Arabic
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=80)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                Arabic("name"),
                name="category_name_once",
                violation_error_message="This category is there already, perhaps in another spelling.",
            )
        ]

    def __str__(self):
        return self.name
```

```console
$ python manage.py makemigrations catalog --name one_spelling
Migrations for 'catalog':
  catalog/migrations/0002_one_spelling.py
    + Create constraint category_name_once on model category
```

Open the new file and add this package's migration to `dependencies`. On PostgreSQL the constraint uses the function that this
migration creates, so it has to come first. Django does not know that by itself:

% run: python $TRY/add_dependency.py catalog/migrations/0002_one_spelling.py
```{literalinclude} ../examples/0002_one_spelling.py
:language: python
:caption: catalog/migrations/0002_one_spelling.py
:lines: 6-
:emphasize-lines: 8
```

```console
$ python manage.py migrate catalog
Operations to perform:
  Apply all migrations: catalog
Running migrations:
  Applying catalog.0002_one_spelling... OK
```

## What happens now

Forms and `full_clean()` say it in words, before anything is saved:

% stop
```pycon
>>> from catalog.models import Category
>>> Category(name="الأحذيه").full_clean()
Traceback (most recent call last):
  ...
django.core.exceptions.ValidationError: {'__all__': ['This category is there already, perhaps in another spelling.']}
```

The database refuses it too, whichever way it comes in:

```pycon
>>> Category.objects.create(name="الأحذيه")
Traceback (most recent call last):
  ...
django.db.utils.IntegrityError: ...
```

## Take the one that is there, or make it

For imports, put the lookup in the search and the spelling you want to save in `defaults`:

```pycon
>>> Category.objects.get_or_create(name__arabic="الساعات", defaults={"name": "الساعات"})
(<Category: الساعات>, False)
>>> Category.objects.get_or_create(name__arabic="الإكسسوارات", defaults={"name": "الإكسسوارات"})
(<Category: الإكسسوارات>, True)
>>> Category.objects.get_or_create(name__arabic="الاكسسوارات", defaults={"name": "الاكسسوارات"})
(<Category: الإكسسوارات>, False)
```

## On SQLite

A constraint of this kind ties the database file to Django. Another program that opens the file can read it, but it cannot write to that
table, because it does not know the function. If something besides Django writes to the file, leave the constraint out and rely on
`full_clean()`.
