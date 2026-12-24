# django-arabic-search

People write the same Arabic name in several ways: `أحمد`, `احمد`, `أحْمَد`. Django compares letter by letter, so a search for one
of them misses the others:

```python
Customer.objects.filter(name__icontains="احمد")          # misses أحمد علي
Customer.objects.filter(name__arabic__contains="احمد")   # finds أحمد علي, احمد على and أحْمَد  عليّ
```

This package adds that `arabic` lookup. It works on PostgreSQL and SQLite, in the admin's search box, in unique constraints, and with
an index. Arabic guide: <https://arabybot.com/guides/arabic-search-django>

## Install

Django 5.2 to 6.1, Python 3.10 or newer.

```
pip install https://github.com/arabybot/django-arabic-search/releases/download/1.0.0/django_arabic_search-1.0.0-py3-none-any.whl
```

```python
INSTALLED_APPS = [
    # ...
    "arabic_search",
]
```

```
python manage.py migrate arabic_search
```

On PostgreSQL the migration creates one function, `django_arabic_normalize(text)`. It needs no extension and no superuser. On SQLite
every connection learns the same function from Python.

## Use

`arabic` goes between the field and any text lookup. It works on `CharField`, `TextField` and the fields made from them.

```python
Customer.objects.filter(name__arabic="احمد علي")
Customer.objects.filter(name__arabic__startswith="فاطمه")
Customer.objects.filter(city__name__arabic__contains="القاهره")
```

The admin takes it as it is:

```python
class CustomerAdmin(admin.ModelAdmin):
    search_fields = ["name__arabic__contains", "phone"]
```

A coupon, a category or a tag that may exist only once, however it is spelled:

```python
from arabic_search.lookups import Arabic

class Meta:
    constraints = [models.UniqueConstraint(Arabic("name"), name="category_name_once")]
```

In Python, for a comparison outside the database:

```python
from arabic_search import normalize

normalize("أحْمَد  علىّ")  # "احمد علي"
```

## An index on PostgreSQL

`contains` reads the whole table unless there is a trigram index:

```python
from django.contrib.postgres.indexes import GinIndex, OpClass
from arabic_search.lookups import Arabic

class Meta:
    indexes = [GinIndex(OpClass(Arabic("name"), name="gin_trgm_ops"), name="customer_name_arabic")]
```

After `makemigrations`, open the new file and add two things: the extension, and this package's migration, which has to run first.

```python
from django.contrib.postgres.operations import TrigramExtension

class Migration(migrations.Migration):
    dependencies = [("arabic_search", "0001_initial"), ...]
    operations = [TrigramExtension(), ...]
```

A trigram index needs at least three letters in the search. To find whole names, a plain `models.Index(Arabic("name"), name="...")`
is enough. It needs no extension, and neither does the unique constraint above, but both need the dependency.

On SQLite an index or a constraint of this kind ties the file to Django: another program cannot write to that table, because it does
not know the function.

## What counts as the same

| Written | Compared as |
|---|---|
| `أ إ آ ٱ` | `ا` |
| `ة` | `ه` |
| `ى ئ` | `ي` |
| `ؤ` | `و` |
| Persian and Urdu `ی ک ہ` | `ي ك ه` |
| Vowel signs, shadda, tatweel, invisible marks of direction | nothing |
| Joined shapes from old programs and PDF files | the letters |
| `٠١٢` and `۰۱۲` | `012` |
| Several spaces | one |
| Capital Latin letters | small |

The Python rules and the PostgreSQL function are run against the same 1,588 texts, so both databases give the same answers.

## Long texts

For articles, the full-text search of PostgreSQL is the better tool, and it needs nothing from here. Its Arabic stemmer reads past
hamza and vowel signs by itself, and finds `المدرسة` when someone types `مدرسة`:

```python
from django.contrib.postgres.search import SearchQuery, SearchVector

Article.objects.annotate(words=SearchVector("body", config="arabic")).filter(words=SearchQuery("مدرسة", config="arabic"))
```

Do not put `Arabic("body")` inside the `SearchVector`: it turns `ة` into `ه`, and the stemmer then misses the word.

## Not here

- **MySQL and MariaDB**: the lookup says so with `NotSupportedError`. For MariaDB there is
  [mariadb-arabic](https://github.com/arabybot/mariadb-arabic), used from SQL.
- **Typing mistakes**: `احمد` does not find `احمذ`. `TrigramSimilarity` in `django.contrib.postgres` does that.

Made by [ArabyBot](https://arabybot.com/?lang=en), the Arabic business messaging platform. MIT licence.
