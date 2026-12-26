# The page where customers connect a domain

Two pages are enough: one where the customer types the domain, and one that shows which records are missing. This guide continues with the
project of the [tutorial](../tutorial.md), where every shop now has an owner who signs in:

% run: bash $TRY/tutorial_state.sh
% cd: saas
```{code-block} python
:caption: shops/models.py

from customer_domains.models import CustomerDomain
from django.conf import settings
from django.db import models


class Shop(models.Model):
    title = models.CharField(max_length=100)
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)

    def __str__(self):
        return self.title


class ShopDomain(CustomerDomain):
    shop = models.ForeignKey(Shop, on_delete=models.CASCADE)
```

The shops of the tutorial have no owner, and the new field needs one. In a practice project the simplest way is to begin again with an empty
database:

```console
$ rm db.sqlite3 shops/migrations/0001_initial.py
$ python manage.py makemigrations shops
Migrations for 'shops':
  shops/migrations/0001_initial.py
    + Create model Shop
    + Create model ShopDomain
```

Then `python manage.py migrate`.

% run: python manage.py migrate > /dev/null
## The form

```{code-block} python
:caption: shops/forms.py

from customer_domains.fields import DomainFormField
from django import forms


class DomainForm(forms.Form):
    name = DomainFormField(label="Your domain")
```

`DomainFormField` takes what people paste, returns the plain name, and explains in the language of the page why a name cannot be used: a
server address, a name without an ending, or one of your own names. If you prefer a `ModelForm`, `fields = ["name"]` gives you the same
field.

## The views

```{code-block} python
:caption: shops/views.py

from customer_domains.dns import DNSUnavailable
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render

from shops.forms import DomainForm
from shops.models import ShopDomain


def home(request):
    if request.customer_domain:
        return HttpResponse(f"Welcome to {request.customer_domain.shop}\n")
    return HttpResponse("Open a shop with us\n")


def ask_the_dns(request, domain):
    try:
        domain.check_dns()
    except DNSUnavailable:
        messages.error(request, "The DNS did not answer. Try again in a minute.")


@login_required
def connect(request):
    form = DomainForm(request.POST or None)
    if form.is_valid():
        # The same domain typed twice stays one row, with the same proof.
        domain, created = ShopDomain.objects.get_or_create(shop=request.user.shop, name=form.cleaned_data["name"])
        ask_the_dns(request, domain)
        return redirect("domain", domain.pk)
    return render(request, "shops/connect.html", {"form": form})


@login_required
def domain(request, pk):
    # Looked up under the shop of the visitor, so nobody can open the domain of another customer.
    domain = get_object_or_404(ShopDomain, pk=pk, shop=request.user.shop)
    if request.method == "POST":
        ask_the_dns(request, domain)
        return redirect("domain", domain.pk)
    return render(request, "shops/domain.html", {"domain": domain})
```

```{code-block} python
:caption: saas/urls.py

from customer_domains.views import caddy_ask
from django.contrib import admin
from django.urls import path

from shops import views

urlpatterns = [
    path("", views.home),
    path("domains/connect/", views.connect, name="connect"),
    path("domains/<int:pk>/", views.domain, name="domain"),
    path("admin/", admin.site.urls),
    path("caddy/ask", caddy_ask),
]
```

`check_dns()` asks several questions at once and usually takes less than a second. When a resolver is slow it can take longer: each question
waits up to `TIMEOUT` for each resolver. If you would rather not keep the customer waiting, leave the check out of `connect`, and let the
[command](../reference/commands.md) find the domain.

## The templates

```{code-block} html
:caption: shops/templates/shops/connect.html

<h1>Use your own domain</h1>
<form method="post">
  {% csrf_token %}
  {{ form }}
  <button>Connect</button>
</form>
```

```{code-block} html
:caption: shops/templates/shops/domain.html

<h1 dir="auto">{{ domain }}</h1>
{% for message in messages %}<p role="alert">{{ message }}</p>{% endfor %}

{% if domain.is_connected %}
  <p>Connected. <a href="https://{{ domain.name }}/">Open your shop</a></p>
{% endif %}
{% for sentence in domain.messages %}<p>{{ sentence }}</p>{% endfor %}

{% if domain.problems %}
  <table>
    <tr><th>Type</th><th>Host</th><th>Value</th><th></th></tr>
    {% for record in domain.records %}
      <tr dir="ltr">
        <td>{{ record.type }}</td>
        <td><code>{{ record.host }}</code></td>
        <td><code>{{ record.value }}</code></td>
        <td>{{ record.ok|yesno:"found,missing" }}</td>
      </tr>
    {% endfor %}
  </table>
  <form method="post">{% csrf_token %}<button>Check again</button></form>
{% endif %}
```

`record.host` is what most DNS providers want in their field "Host" or "Name": `shop`, `_verify.shop`, or `@` for the domain itself. A few
want the full name. It is in `record.name`.

A connected domain can have problems as well, when its records were changed later. The page above then shows both, and your customer has
[14 days](../ownership.md#a-connected-domain-that-stops-leading-to-you) to repair it.

## Without a CNAME

A domain without a subdomain, such as `example.com`, cannot hold a CNAME record. What the table shows then depends on your settings:

- With `ADDRESSES` it shows an A record for each address, and an AAAA record for each IPv6 address.
- Without `ADDRESSES` it shows an `ALIAS` to your `TARGET`. Some DNS providers offer this under the names ALIAS, ANAME or CNAME
  flattening, and others do not. Set `ADDRESSES` if you can.

Next: [test these pages](testing.md) without the internet.
