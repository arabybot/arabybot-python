# Search in the admin

% fresh
% run: bash $TRY/new_project.sh shop orders
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

The examples on this page use customers and their orders:

```{code-block} python
:caption: orders/models.py

from django.db import models


class Customer(models.Model):
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True)

    def __str__(self):
        return self.name


class Order(models.Model):
    number = models.CharField(max_length=20)
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE)

    def __str__(self):
        return self.number
```

## The search box

Write the lookup in full in `search_fields`. Other fields stay as they are:

```{code-block} python
:caption: orders/admin.py

from django.contrib import admin

from orders.models import Customer, Order


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    search_fields = ["name__arabic__contains", "phone"]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    search_fields = ["number", "customer__name__arabic__contains"]
    autocomplete_fields = ["customer"]
```

% run: python manage.py makemigrations orders && python manage.py migrate
```pycon
>>> from orders.models import Customer, Order
>>> mona = Customer.objects.create(name="منى أحمد إبراهيم", phone="0100 000 0001")
>>> order = Order.objects.create(number="A-1001", customer=mona)
```

`OrderAdmin` follows the relation to the customer's name, with the same two underscores that a query uses. To see what the admin finds
without opening a browser, ask it from Django's shell:

% env: DJANGO_ALLOW_ASYNC_UNSAFE=1
```pycon
>>> from django.contrib.admin import site
>>> def found(model, typed):
...     admin = site.get_model_admin(model)
...     rows, _ = admin.get_search_results(None, model.objects.all(), typed)
...     return [str(row) for row in rows]
>>> found(Order, "مني احمد")
['A-1001']
>>> found(Order, "ابراهيم منى")
['A-1001']
>>> found(Order, "A-1001")
['A-1001']
```

The admin splits what is typed into words and wants each of them, so `ابراهيم منى` finds `منى أحمد إبراهيم`.

## Choosing a customer in the order's form

`autocomplete_fields` on the order uses the `search_fields` of `CustomerAdmin`. There is nothing more to set: the box where the
customer is chosen finds every spelling too.

## Only the beginning, or the whole name

Django has short signs for this, `^name` and `=name`. They do not combine with `arabic`, so write the lookup out:

| Instead of | Write |
| --- | --- |
| `"^name"` | `"name__arabic__startswith"` |
| `"=name"` | `"name__arabic"` |

Since the admin looks for each word on its own, `name__arabic` finds only names of one word.

## A large table

Each search in the admin runs two queries, one for the rows and one for their number. When that becomes slow on PostgreSQL, add
[the index](postgresql-index.md). An index is used only when every field in `search_fields` has one, because the admin joins them with
OR. If the total number of rows is slow as well, set `show_full_result_count = False` on the admin class.
