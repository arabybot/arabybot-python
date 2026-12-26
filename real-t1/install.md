# Install

You need Python 3.10 or newer and Django 5.2, 6.0 or 6.1.

```shell
pip install django-customer-domains
```

PostgreSQL and SQLite guarantee that only one row can hold a connected domain. MySQL and MariaDB work too, but without that guarantee,
because they have no unique constraints with a condition. There the package alone takes care of it.

## The model

The package has no table of its own. Inherit from its model, and add whom a domain belongs to:

% run: python -m pip uninstall -y -q django-customer-domains; python -m pip install -q $SOURCE
% run: rm -rf shopsite && django-admin startproject shopsite && cd shopsite && python manage.py startapp shops && printf 'INSTALLED_APPS += ["shops"]\n' >> shopsite/settings.py
% cd: shopsite
```{code-block} python
:caption: shops/models.py

from customer_domains.models import CustomerDomain
from django.db import models


class Shop(models.Model):
    title = models.CharField(max_length=100)


class ShopDomain(CustomerDomain):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE)
```

If your model needs a `Meta` of its own, let it inherit too, `class Meta(CustomerDomain.Meta):`. Otherwise the constraint is lost.

## The settings

```{code-block} python
:caption: shopsite/settings.py, at the end

INSTALLED_APPS += ["customer_domains"]
MIDDLEWARE.insert(0, "customer_domains.middleware.CustomerDomainMiddleware")
ALLOWED_HOSTS = ["*"]

CUSTOMER_DOMAINS = {
    "MODEL": "shops.ShopDomain",
    "OWN": ["yoursaas.example"],
    "TARGET": "customers.yoursaas.example",
    "ADDRESSES": ["203.0.113.10"],
}
```

`OWN`
: Your own names. Everything under them counts as yours too, so no customer can connect `admin.yoursaas.example`.

`TARGET`
: The name a customer's subdomain points to with a CNAME record. Give this name an A record with the address of your server. When the server
  moves one day, you change that single record, and all subdomains follow.

`ADDRESSES`
: The addresses of your server, for domains without a subdomain. `example.com` itself cannot hold a CNAME record, so its owner needs
  an A record with a number. Choose an address that you can keep.

The middleware has to be the first one, because it is what refuses unknown hosts. All options are in [the settings](reference/settings.md).

`manage.py check` finds mistakes in all of this:

```console
$ python manage.py check
System check identified no issues (0 silenced).
$ python manage.py makemigrations
Migrations for 'shops':
  shops/migrations/0001_initial.py
    + Create model Shop
    + Create model ShopDomain
```

Then run `migrate`.

## The cron job

% skip: a line for cron
```shell
*/5 * * * * cd /srv/shopsite && .venv/bin/python manage.py check_customer_domains
```

Every five minutes it asks the DNS about the domains that wait for their records, and once a day about the connected ones. It prints a line
only when a domain was connected or released, so cron writes you no mail on a quiet day. [More about the command](reference/commands.md).

## Several server processes

The answer to "whose domain is this?" is remembered for 30 seconds in your default cache. With Django's own default, which is a cache in the
memory of each process, a domain that was just connected can give a 404 in another process for up to 30 seconds. With Redis, Memcached
or the database as the cache, all processes see it at once.
