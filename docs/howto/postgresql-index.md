# An index on PostgreSQL

% fresh
% run: bash $TRY/new_project.sh shop people
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

A search with `contains` reads every row of the table. That is fine for some thousand names. With hundreds of thousands, a trigram index
lets PostgreSQL go straight to the rows that can match.

```{code-block} python
:caption: people/models.py

from arabic_search.lookups import Arabic
from django.contrib.postgres.indexes import GinIndex, OpClass
from django.db import models


class Person(models.Model):
    name = models.CharField(max_length=100)

    class Meta:
        indexes = [
            GinIndex(OpClass(Arabic("name"), name="gin_trgm_ops"), name="person_name_arabic"),
        ]

    def __str__(self):
        return self.name
```

`OpClass` needs Django's own app for PostgreSQL in `INSTALLED_APPS`:

% skip: the trial project has it already
```python
INSTALLED_APPS = [
    # ...
    "django.contrib.postgres",
    "arabic_search",
]
```

## The migration

% run: python manage.py makemigrations people
Run `makemigrations`, then open the new file and add two things that Django cannot know:

- this package's migration under `dependencies`, because the index uses the function it creates,
- `TrigramExtension()` as the first operation. It switches on `pg_trgm`, which comes with PostgreSQL.

% run: python $TRY/add_dependency.py people/migrations/0001_initial.py trigram
```{literalinclude} ../examples/0001_initial.py
:language: python
:caption: people/migrations/0001_initial.py
:lines: 3-
:emphasize-lines: 3, 12, 16
```

```console
$ python manage.py migrate people
Operations to perform:
  Apply all migrations: people
Running migrations:
  Applying arabic_search.0001_initial... OK
  Applying people.0001_initial... OK
```

For a model that has its table already, the same two lines go into the migration that adds the index. On a busy table use
[`AddIndexConcurrently`](https://docs.djangoproject.com/en/stable/ref/contrib/postgres/operations/#concurrent-index-operations), which
does not stop people from writing while the index is built.

If your database user may not create extensions, somebody with that right runs `CREATE EXTENSION pg_trgm;` once in the database, and the
operation then finds it there.

## See that it is used

200,000 names, and one that is searched for:

```pycon
>>> from people.models import Person
>>> names = ["محمد حسن", "سارة سالم", "منى خالد", "يوسف كريم"]
>>> _ = Person.objects.bulk_create(Person(name=f"{names[i % 4]} {i}") for i in range(200_000))
>>> _ = Person.objects.create(name="أُسامة إبراهيم")
>>> from django.db import connection
>>> _ = connection.cursor().execute("VACUUM ANALYZE people_person")
>>> search = Person.objects.filter(name__arabic__contains="اسامه")
>>> search.count()
1
>>> print(search.explain())
Bitmap Heap Scan on people_person  (cost=...)
  Recheck Cond: (django_arabic_normalize((name)::text) ~~ '%اسامه%'::text)
  ->  Bitmap Index Scan on person_name_arabic  (cost=...)
        Index Cond: (django_arabic_normalize((name)::text) ~~ '%اسامه%'::text)
```

`Bitmap Index Scan on person_name_arabic` is the line to look for. With `Seq Scan` the whole table was read. The reason is usually one of
these:

- What was typed has fewer than three letters. A trigram is three signs, so `contains="مح"` has nothing to look up.
- The table is small, and reading it is quicker than using an index.
- The search joins this field with another one by OR, and the other one has no index.

## Whole names and beginnings

To find whole names, an ordinary index is enough and needs no extension:

% skip: a fragment, tested with the unique constraint
```python
indexes = [models.Index(Arabic("name"), name="person_name_whole")]
```

It serves `name__arabic="..."` and `name__arabic__in=[...]`. The dependency on this package's migration is needed here too. For
`startswith`, use the trigram index above.

## What it costs

The index is written each time a name changes, and it takes room on the disk:

```pycon
>>> with connection.cursor() as cursor:
...     for name in ("people_person", "person_name_arabic"):
...         _ = cursor.execute("SELECT pg_size_pretty(pg_relation_size(%s))", [name])
...         print(name, cursor.fetchone()[0])
people_person 12 MB
person_name_arabic 9816 kB
```
