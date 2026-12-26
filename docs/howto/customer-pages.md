# Other pages under the customer's domain

With one set of addresses for all hosts, `https://shop.example.com/admin/` shows your sign-in page under the name of your customer. Give
the customers' domains their own list of pages:

% run: bash $TRY/tutorial_state.sh
% cd: saas
% run: python $TRY/connected.py
```{code-block} python
:caption: shops/customer_urls.py

from django.urls import path

from shops.views import home

urlpatterns = [
    path("", home),
]
```

Add it to your options:

% run: printf '\nCUSTOMER_DOMAINS["URLCONF"] = "shops.customer_urls"\n' >> saas/settings.py
% skip: written above
```python
CUSTOMER_DOMAINS = {
    # ...
    "URLCONF": "shops.customer_urls",
}
```

% start: python manage.py runserver --noreload
```console
$ curl -s -H "Host: shop.example.com" http://127.0.0.1:8000/
Welcome to Sara's bookshop
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Host: shop.example.com" http://127.0.0.1:8000/admin/
404
$ curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/admin/
302
```

Your own name still uses `ROOT_URLCONF`.

## Links between the two

`reverse()` and `{% url %}` look in the list of the current request. On a customer's page they know only `shops.customer_urls`. For a link to
your own site, name the other list, and write your host in front:

% skip: a fragment
```python
from django.urls import reverse

"https://yoursaas.example" + reverse("connect", urlconf="saas.urls")
```

In a cron job or a worker there is no request, so `reverse()` uses `ROOT_URLCONF` there. A link into a customer's shop then needs
`urlconf="shops.customer_urls"`, with `https://` and `domain.name` in front.

## Only the data of this customer

The middleware finds the row, and the rest is yours: each query on a customer's page has to start from it. A helper keeps it in one place:

% skip: a fragment
```python
def current_shop(request):
    if request.customer_domain is None:
        raise Http404
    return request.customer_domain.shop


def product(request, pk):
    product = get_object_or_404(current_shop(request).products, pk=pk)
```

`Product.objects.get(pk=pk)` in such a view would show the products of every shop under every domain.

## Sign-in and forms

- Cookies belong to a host. Somebody who is signed in on `yoursaas.example` is a stranger on `shop.example.com`. Leave
  `SESSION_COOKIE_DOMAIN` and `CSRF_COOKIE_DOMAIN` empty, because a cookie for your own domain is refused by browsers on another one.
- Behind a server that takes care of HTTPS, such as Caddy or nginx, Django sees plain HTTP and refuses every form with
  `CSRF verification failed`, because the browser says `https://` and Django expects `http://`. The names of your customers do not fit in
  `CSRF_TRUSTED_ORIGINS`. Tell Django how it can recognise HTTPS instead:

  ```python
  SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
  ```

  Do this only if your server sets the header itself on every request, as Caddy does.
