# Tutorial: a customer's domain, from the first word to the page

You will build a very small site where shops have pages, and let the shop of one customer answer under `shop.example.com`. It takes
about fifteen minutes. You need Python 3.12 or newer and a terminal, but no domain: a DNS of thirty lines on your own computer plays the
part of the real one, so you can add records and see what changes.

On Windows, write `py` where this page says `python`.

## 1. A new project

In an empty folder:

% fresh
```shell
python -m venv .venv
source .venv/bin/activate    # on Windows: .venv\Scripts\activate
pip install django-customer-domains
```

% run: python -m pip uninstall -y -q django-customer-domains; python -m pip install -q $SOURCE
```shell
django-admin startproject saas
cd saas
python manage.py startapp shops
```

% cd: saas
## 2. A model for the domains

You write the model yourself, because only you know who a domain belongs to. Here it is a shop:

```{code-block} python
:caption: shops/models.py

from customer_domains.models import CustomerDomain
from django.db import models


class Shop(models.Model):
    title = models.CharField(max_length=100)

    def __str__(self):
        return self.title


class ShopDomain(CustomerDomain):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE)
```

## 3. The settings

```{code-block} python
:caption: saas/settings.py, at the end

INSTALLED_APPS += ["customer_domains", "shops"]
MIDDLEWARE.insert(0, "customer_domains.middleware.CustomerDomainMiddleware")
ALLOWED_HOSTS = ["*"]  # the middleware refuses unknown hosts instead

CUSTOMER_DOMAINS = {
    "MODEL": "shops.ShopDomain",
    "OWN": ["yoursaas.example"],  # your own name, with everything under it
    "TARGET": "customers.yoursaas.example",  # what a customer's subdomain has to point to
    "RESOLVERS": ["http://127.0.0.1:8053/"],  # only for this tutorial
}
```

`ALLOWED_HOSTS` is Django's list of names your site answers to. You cannot write your customers' domains there, because they come and go
while the site runs. So it allows all of them, and the middleware looks each name up.

```console
$ python manage.py check
System check identified no issues (0 silenced).
$ python manage.py makemigrations shops
Migrations for 'shops':
  shops/migrations/0001_initial.py
    + Create model Shop
    + Create model ShopDomain
$ python manage.py migrate
Operations to perform:
  Apply all migrations: admin, auth, contenttypes, sessions, shops
Running migrations:
...
  Applying shops.0001_initial... OK
```

## 4. A DNS to play with

Save this next to `manage.py`:

```{literalinclude} examples/pretend_dns.py
:language: python
:caption: pretend_dns.py
```

Start it in a second terminal, and leave it running:

% start: python pretend_dns.py
% skip: started above
```shell
python pretend_dns.py
```

It reads `records.txt` for every question. The file is empty now, like the DNS of a customer who has just asked you for their own domain.

## 5. The customer types a domain

Open Django's shell with `python manage.py shell`. In a real site this happens in a form:

% env: DJANGO_SETTINGS_MODULE=saas.settings
```pycon
>>> from shops.models import Shop, ShopDomain
>>> shop = Shop.objects.create(title="Sara's bookshop")
>>> domain = ShopDomain(shop=shop, name="https://Shop.Example.com/cart")
>>> domain.full_clean()
>>> domain.save()
>>> domain.name
'shop.example.com'
```

What the customer pasted is an address, and what you keep is the name in it. Now ask the DNS:

```pycon
>>> domain.check_dns()
False
>>> for message in domain.messages:
...     print(message)
shop.example.com has no record yet. Add the one below at your DNS provider.
Add the TXT record below, to show that shop.example.com is yours.
>>> for record in domain.records:
...     print(record["type"], record["host"], record["value"], record["ok"])
CNAME shop customers.yoursaas.example False
TXT _verify.shop ... False
```

`messages` are sentences for the customer, and `records` is what they have to add at the company that holds their DNS. The first record
brings the visitors to you. The second one holds a random text, so yours is different from this one. Whoever can add it controls the domain.

## 6. The customer adds the records

Customers rarely get both right at once. Add only the first:

```pycon
>>> def add(record):
...     with open("records.txt", "a") as file:
...         print(record["name"], record["type"], record["value"], file=file)
>>> add(domain.records[0])
>>> domain.check_dns()
False
>>> domain.messages
['Add the TXT record below, to show that shop.example.com is yours.']
>>> [record["ok"] for record in domain.records]
[True, False]
```

Then the second, and leave the shell with `exit()`:

```pycon
>>> add(domain.records[1])
```

On a live site nobody calls `check_dns()` by hand. A command looks at all the domains that wait, and a cron job runs it every few minutes:

```console
$ python manage.py check_customer_domains
shop.example.com: connected
```

## 7. The page of the customer

The middleware has already found out whose domain a request came to. The row is in `request.customer_domain`, and on your own name it is
`None`:

```{code-block} python
:caption: shops/views.py

from django.http import HttpResponse


def home(request):
    if request.customer_domain:
        return HttpResponse(f"Welcome to {request.customer_domain.shop}\n")
    return HttpResponse("Open a shop with us\n")
```

```{code-block} python
:caption: saas/urls.py

from customer_domains.views import caddy_ask
from django.contrib import admin
from django.urls import path

from shops.views import home

urlpatterns = [
    path("", home),
    path("admin/", admin.site.urls),
    path("caddy/ask", caddy_ask),
]
```

% start: python manage.py runserver --noreload
% skip: started above
```shell
python manage.py runserver
```

`shop.example.com` does not lead to your computer, so tell curl to ask your computer under that name:

```console
$ curl -s -H "Host: shop.example.com" http://127.0.0.1:8000/
Welcome to Sara's bookshop
$ curl -s http://127.0.0.1:8000/
Open a shop with us
$ curl -s -w " (%{http_code})" -H "Host: other.example.com" http://127.0.0.1:8000/
Unknown domain (404)
```

The last one is a domain nobody connected. It leads to your server all the same, which happens every day on a public address, and it gets
nothing.

The third address in `urls.py` is for the certificates. Before Caddy creates one, it asks whether the domain is one of yours:

```console
$ curl -s -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:8000/caddy/ask?domain=shop.example.com"
200
$ curl -s -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:8000/caddy/ask?domain=other.example.com"
404
```

## What you have now

A site that takes a domain, says what is missing, connects it when the records are there, and serves the right customer under it. For the
real DNS, take `RESOLVERS` out of the settings. From here:

- [The page where customers connect a domain](howto/connect-page.md), with the table of records.
- [Certificates with Caddy](howto/caddy.md), so that `https://shop.example.com` works.
- [Who gets a domain, and until when](ownership.md): two customers with the same domain, and domains that stop working.
