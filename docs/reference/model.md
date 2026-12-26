# The model and the names in Python

## `CustomerDomain`

An abstract model in `customer_domains.models`. Your own model inherits from it and adds the customer. It brings these fields:

```{from-the-code} fields Field | Type | What it holds
name: The domain, in the form the DNS uses: small letters, and `xn--` for other alphabets.
proof: The value of the TXT record. It is made when the row is created, and again when the domain is released or gets another name.
records: The records of the last check. A list of dictionaries with `type`, `host`, `name`, `value` and `ok`.
problems: The problems of the last check. See [the codes](problems.md).
created_at: When the row was made.
checked_at: When the DNS last answered.
connected_at: Since when the domain is served. Empty when it is not.
failing_since: Since when a connected domain has a problem. Empty when it has none.
```

A constraint in the database lets only one row with the same `name` have a value in `connected_at`.

```{eval-rst}
.. py:currentmodule:: customer_domains.models

.. autoclass:: CustomerDomain()
   :no-members:
   :no-index-entry:

   .. automethod:: check_dns
   .. automethod:: release
   .. autoproperty:: messages

   .. py:property:: is_connected

      Whether the domain is served. Also true while a connected domain has a problem.

   .. py:property:: readable_name

      The name as its owner reads it: ``xn--pgbep1f.com`` is ``متجر.com``. Also what ``str()`` gives.
```

## Queries

`ShopDomain.objects` has two methods besides the usual ones, and they work after `filter()` as well:

```{eval-rst}
.. automethod:: customer_domains.models.CustomerDomainQuerySet.serving

.. py:method:: customer_domains.models.CustomerDomainQuerySet.connected

   The rows that are served.
```

If you write a manager of your own, build it with `CustomerDomainQuerySet.as_manager()` or a class that inherits from it, because the
middleware uses `serving()`.

A filter takes the name in any spelling:

% run: bash $TRY/tutorial_state.sh
% cd: saas
% run: python $TRY/connected.py
% env: DJANGO_SETTINGS_MODULE=saas.settings
```pycon
>>> from shops.models import ShopDomain
>>> ShopDomain.objects.filter(name="Shop.Example.com").count()
1
>>> ShopDomain.objects.connected().first()
<ShopDomain: shop.example.com>
```

## On a request

`request.customer_domain` is set by the middleware for every request that gets through. It is the row of the customer, or `None` on your own
names. On hosts that are neither, the middleware answers `404` with the text `Unknown domain`, and your code does not run.

## The DNS did not answer

```{eval-rst}
.. autoexception:: customer_domains.dns.DNSUnavailable
```

`check_dns()` raises it, and changes nothing in the row. Try again later.

## Names

```{eval-rst}
.. autofunction:: customer_domains.names.clean_name
.. autofunction:: customer_domains.names.readable_name
.. autoexception:: customer_domains.names.BadName
```

```pycon
>>> from customer_domains.names import BadName, clean_name, readable_name
>>> clean_name(" https://Shop.Example.com:443/cart?x=1 ")
'shop.example.com'
>>> clean_name("متجر.com")
'xn--pgbep1f.com'
>>> readable_name("xn--pgbep1f.com")
'متجر.com'
>>> try:
...     clean_name("203.0.113.10")
... except BadName as error:
...     print(error.code)
address
```

## Fields for your own forms

`customer_domains.fields.DomainFormField`
: A form field. It takes what people type, and gives the plain name or a `ValidationError` with the sentence to show.

`customer_domains.fields.DomainField`
: The model field behind `name`. Use it if another model of yours holds a domain too.

## Signals

`domain_connected`, `domain_failing` and `domain_released` in `customer_domains.signals`. Each is sent with `domain`. When they are sent is in
[Tell the customer by email](../howto/emails.md).
