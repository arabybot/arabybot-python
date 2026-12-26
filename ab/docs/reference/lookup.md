# The lookup and the expression

% fresh
% run: bash $TRY/new_project.sh shop people
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

## In a query: `arabic`

The app registers `arabic` on `CharField` and `TextField`, and so on every field made from them, such as `EmailField` and `SlugField`. It
is what Django calls a transform: it changes both sides before they are compared, and another lookup may follow it.

| Written | Meaning |
| --- | --- |
| `name__arabic="..."` | the whole name |
| `name__arabic__in=[...]` | one of several whole names |
| `name__arabic__contains="..."` | part of it |
| `name__arabic__startswith="..."`, `name__arabic__endswith="..."` | its beginning, its end |
| `customer__name__arabic__contains="..."` | the same through a relation |

Capital and small Latin letters count as the same, so `contains` and `icontains` give the same rows after `arabic`. Use the shorter one.

`%` and `_` in the text are ordinary signs, as in every lookup of Django.

## Compare two columns

```{code-block} python
:caption: people/models.py

from django.db import models


class Person(models.Model):
    name = models.CharField(max_length=100)
    name_on_card = models.CharField(max_length=100)
```

% run: python manage.py makemigrations people && python manage.py migrate
```pycon
>>> from django.db.models import F
>>> from people.models import Person
>>> _ = Person.objects.create(name="هبة الله", name_on_card="هبه الله")
>>> _ = Person.objects.create(name="علاء سمير", name_on_card="عمرو سمير")
>>> [p.name for p in Person.objects.exclude(name__arabic=F("name_on_card"))]
['علاء سمير']
```

## In other places: `Arabic`

```{eval-rst}
.. autoclass:: arabic_search.lookups.Arabic
   :no-members:
```

The same class is an expression, for indexes, constraints, `annotate()` and `order_by()`:

```pycon
>>> from arabic_search.lookups import Arabic
>>> for name in ["أمل", "بسمة", "اماني", "إيمان"]:
...     _ = Person.objects.create(name=name)
>>> added = Person.objects.filter(name_on_card="")
>>> [p.name for p in added.order_by("name")]
['أمل', 'إيمان', 'اماني', 'بسمة']
>>> [p.name for p in added.order_by(Arabic("name"))]
['اماني', 'أمل', 'إيمان', 'بسمة']
```

This is SQLite, which sorts by the numbers of the signs, and there `أ` and `إ` come before `ا`. The second list is in the order of a phone
book. PostgreSQL sorts by the collation of the database, so there the first list depends on how the database was created.

See [names that may exist once](../howto/unique.md) for a constraint and [an index on PostgreSQL](../howto/postgresql-index.md).

## What it does not do

`regex` and `iregex`
: The pattern is changed like every other text, and small letters mean something else in a pattern: `\D`, everything but digits, becomes
  `\d`, digits. Call the database's function yourself, and the pattern stays as you wrote it:

```pycon
>>> from django.db.models import Func, TextField
>>> plain = Func("name", function="django_arabic_normalize", output_field=TextField())
>>> [p.name for p in Person.objects.annotate(plain=plain).filter(plain__regex=r"^امل\s*$")]
['أمل']
```

A query inside `__in`
: `name__arabic__in=Other.objects.values("name")` ends with the message
  `Bilateral transformations on nested querysets are not implemented`. `Exists` does the same work:

```pycon
>>> from django.db.models import Exists, OuterRef
>>> cards = Person.objects.filter(name_on_card__arabic=OuterRef("name"))
>>> [p.name for p in Person.objects.filter(Exists(cards))]
['هبة الله']
```

MySQL, MariaDB and Oracle
: The lookup raises `NotSupportedError`.

Typing mistakes
: `احمد` does not find `احمذ`. `TrigramSimilarity` in `django.contrib.postgres` is made for that.
