# In the admin

Your support team sees in one list which domain is connected, and what each of the others lacks:

% run: bash $TRY/tutorial_state.sh
% cd: saas
```{code-block} python
:caption: shops/admin.py

from customer_domains.admin import CustomerDomainAdmin
from django.contrib import admin

from shops.models import Shop, ShopDomain

admin.site.register(Shop)


@admin.register(ShopDomain)
class ShopDomainAdmin(CustomerDomainAdmin):
    list_display = ["readable_name", "shop", "connected", "what_is_missing"]
    list_select_related = ["shop"]
    search_fields = ["name", "shop__title"]
```

% start: python pretend_dns.py
% run: python $TRY/three_domains.py
% start: python manage.py runserver --noreload
% run: python $TRY/shot_admin.py
```{image} ../images/admin.png
:alt: The list of domains in the admin. One is connected, one points to another server, and one has no records yet.
```

If the columns of `CustomerDomainAdmin` are enough for you, one line does it: `admin.site.register(ShopDomain, CustomerDomainAdmin)`.

- The action **Check the DNS now** asks for the chosen domains at once, and says what it found. It is what you need while a customer is on
  the phone.
- The page of a domain shows the records with a mark for each one that was found.
- Searching for a name in its own letters does not find it, because the search looks in the stored form: `متجر.com` is stored as
  `xn--pgbep1f.com`.
- Changing the name of a connected domain [disconnects it](../ownership.md#another-name-is-another-domain). If you only want to help with a
  second domain, add a new row.
