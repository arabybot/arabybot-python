# Tutorial: a phone book that finds every spelling

You will build a small Django project with a list of people, a search page and the admin, and see the difference between Django's own
search and the `arabic` lookup. It takes about ten minutes and uses SQLite, so there is no database server to set up.

You need Python 3.12 or newer and a terminal. On Windows, write `py` where this page says `python`.

## 1. A new project

Make an empty folder, open a terminal in it, and create a virtual environment:

% skip: the trial already runs inside a virtual environment
```shell
python -m venv .venv
source .venv/bin/activate    # on Windows: .venv\Scripts\activate
```

Install Django and this package:

```{literalinclude} pip-install.txt
:language: shell
```

Django comes with it. Create a project with one app:

```shell
django-admin startproject phonebook
cd phonebook
python manage.py startapp people
```

% cd: phonebook

Tell Django about both apps:

```{code-block} python
:caption: phonebook/settings.py, at the end

INSTALLED_APPS += ["arabic_search", "people"]
```

## 2. The model

An ordinary model. Nothing in it knows about Arabic:

```{code-block} python
:caption: people/models.py

from django.db import models


class Person(models.Model):
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20)

    def __str__(self):
        return self.name
```

```console
$ python manage.py makemigrations people
Migrations for 'people':
  people/migrations/0001_initial.py
    + Create model Person
$ python manage.py migrate
Operations to perform:
  Apply all migrations: admin, arabic_search, auth, contenttypes, people, sessions
Running migrations:
...
  Applying arabic_search.0001_initial... OK
...
  Applying people.0001_initial... OK
...
```

## 3. The same name in four spellings

Open Django's shell with `python manage.py shell` and add some people. The names are written the way they arrive in real life: with
hamza and without it, with vowel signs, with `ى` at the end where another writes `ي`.

% env: DJANGO_SETTINGS_MODULE=phonebook.settings
```pycon
>>> from people.models import Person
>>> for name, phone in [
...     ("أحمد علي", "0100 000 0001"),
...     ("احمد على", "0100 000 0002"),
...     ("أحْمَد عليّ", "0100 000 0003"),
...     ("فاطمة الزهراء", "0100 000 0004"),
...     ("مؤمن رضا", "0100 000 0005"),
... ]:
...     _ = Person.objects.create(name=name, phone=phone)
```

Search the way Django does it, as a visitor without a hamza on the keyboard would type:

```pycon
>>> Person.objects.filter(name__icontains="احمد").count()
1
```

One of three. Now put `arabic` between the field and the lookup:

```pycon
>>> Person.objects.filter(name__arabic__contains="احمد").count()
3
```

It works in the other direction too. Somebody who types carefully finds what was written in a hurry:

```pycon
>>> [p.phone for p in Person.objects.filter(name__arabic__contains="أحمد عليّ")]
['0100 000 0001', '0100 000 0002', '0100 000 0003']
>>> [p.name for p in Person.objects.filter(name__arabic__startswith="فاطمه")]
['فاطمة الزهراء']
>>> [p.name for p in Person.objects.filter(name__arabic="مومن رضا")]
['مؤمن رضا']
```

The names come back exactly as they were saved. Leave the shell with `exit()`.

## 4. A search page

```{code-block} python
:caption: people/views.py

from django.shortcuts import render

from people.models import Person


def search(request):
    typed = request.GET.get("q", "").strip()
    found = Person.objects.filter(name__arabic__contains=typed) if typed else Person.objects.none()
    return render(request, "people/search.html", {"typed": typed, "found": found})
```

`dir="auto"` lets the browser choose the direction from the text itself, so Arabic names start on the right:

```{code-block} html
:caption: people/templates/people/search.html

<!doctype html>
<title>Phone book</title>
<form>
  <input name="q" value="{{ typed }}" dir="auto" aria-label="Name">
  <button>Search</button>
</form>
<ul>
  {% for person in found %}
  <li dir="auto">{{ person.name }} <bdi>{{ person.phone }}</bdi></li>
  {% endfor %}
</ul>
```

```{code-block} python
:caption: phonebook/urls.py

from django.contrib import admin
from django.urls import path

from people.views import search

urlpatterns = [
    path("", search),
    path("admin/", admin.site.urls),
]
```

Start the server:

% start: python manage.py runserver --noreload 8000
% skip: it runs in the background already
```shell
python manage.py runserver
```

Open <http://127.0.0.1:8000/> and type `احمد`, or ask from a second terminal:

```console
$ curl -s --get --data-urlencode "q=احمد" http://127.0.0.1:8000/ | grep "<li"
  <li dir="auto">أحمد علي <bdi>0100 000 0001</bdi></li>
  <li dir="auto">احمد على <bdi>0100 000 0002</bdi></li>
  <li dir="auto">أحْمَد عليّ <bdi>0100 000 0003</bdi></li>
```

## 5. The admin

The admin's search box takes the lookup as it is:

```{code-block} python
:caption: people/admin.py

from django.contrib import admin

from people.models import Person


@admin.register(Person)
class PersonAdmin(admin.ModelAdmin):
    list_display = ["name", "phone"]
    search_fields = ["name__arabic__contains", "phone"]
```

Create a user with `python manage.py createsuperuser`, restart the server, sign in at <http://127.0.0.1:8000/admin/>, open **Persons**
and search for `على احمد`. Django looks for each word on its own, so the order of the words does not matter either:

% stop
% run: DJANGO_SUPERUSER_PASSWORD=trial-only python manage.py createsuperuser --noinput --username mona --email mona@example.com
% start: python manage.py runserver --noreload 8000
% run: python $TRY/shot_arabic.py $OUT/admin-search.png

![Django's admin with "على احمد" in the search box. The list shows three people: أحمد علي, احمد على and أحْمَد عليّ.](images/admin-search.png)

## What you have now

A search that finds a name however it was typed, with one word added to the query and no change to the data. From here:

- [More on the admin](howto/admin.md), with fields of related models.
- [A name that may exist only once](howto/unique.md), whatever its spelling.
- [An index](howto/postgresql-index.md), when your table on PostgreSQL grows.
