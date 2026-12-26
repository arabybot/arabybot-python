# Compare in Python

% fresh
% run: bash $TRY/new_project.sh shop people
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

The same rules are there as a function, for texts that are not in the database:

```pycon
>>> from arabic_search import normalize
>>> normalize("أحْمَد  علىّ")
'احمد علي'
>>> normalize("أحمد علي") == normalize("احمد على")
True
```

Use the result for comparing, never for showing. `normalize` turns `مكتبة` into `مكتبه`, which a reader takes for a mistake.

## Match a file with a table

A supplier sends a list of names, and each has to be found among your customers. One query for each line works. With a dictionary, one query
is enough for the whole file:

```{code-block} python
:caption: people/models.py

from django.db import models


class Customer(models.Model):
    name = models.CharField(max_length=100)
```

% run: python manage.py makemigrations people && python manage.py migrate
% stop
```{code-block} text
:caption: visits.csv

name,visits
احمد على,12
فاطمه الزهراء,3
سعاد حسني,1
```

```pycon
>>> import csv
>>> from arabic_search import normalize
>>> from people.models import Customer
>>> _ = Customer.objects.bulk_create(Customer(name=n) for n in ["أحمد علي", "فاطمة الزهراء"])
>>> known = {normalize(customer.name): customer for customer in Customer.objects.all()}
>>> with open("visits.csv", encoding="utf-8") as file:
...     for row in csv.DictReader(file):
...         customer = known.get(normalize(row["name"]))
...         print(row["visits"], customer.name if customer else "not found")
12 أحمد علي
3 فاطمة الزهراء
1 not found
```

Two customers with the same name in two spellings share one entry in such a dictionary, and the later one wins.
[Find these pairs](unique.md) first if that matters.

## Without a project

`normalize` needs no settings and no database, so it works in a script as well:

```console
$ python -c "from arabic_search import normalize; print(normalize('٠١٠٠ ٠٠٠ ٠٠٠١'))"
0100 000 0001
```
