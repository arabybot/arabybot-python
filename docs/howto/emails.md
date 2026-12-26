# Tell the customer by email

DNS records take minutes or hours to arrive, and by then the customer has closed the page. Three signals tell you when something happened:

| Signal | When |
| --- | --- |
| `domain_connected` | The records are there and the domain is served |
| `domain_failing` | A connected domain has a problem for the first time. It is still served |
| `domain_released` | The domain is no longer served: it failed for too long, another customer proved it, or you called `release()` |

Each is sent with `domain`, the row of your model.

This continues with the project of [the page where customers connect a domain](connect-page.md):

% cd: saas
```{code-block} python
:caption: shops/receivers.py

from customer_domains.signals import domain_connected, domain_failing, domain_released
from django.core.mail import send_mail
from django.dispatch import receiver


def write(domain, subject, *lines):
    send_mail(subject, "\n".join(lines), "support@yoursaas.example", [domain.shop.owner.email])


@receiver(domain_connected)
def connected(domain, **kwargs):
    write(domain, f"{domain} is connected", f"Your shop is now at https://{domain.name}/")


@receiver(domain_failing)
def failing(domain, **kwargs):
    write(domain, f"{domain} has a problem", *domain.messages, "Your shop stays there for 14 more days.")


@receiver(domain_released)
def released(domain, **kwargs):
    write(domain, f"{domain} is no longer connected", "You can connect it again in your settings.")
```

Django has to load the file when it starts:

```{code-block} python
:caption: shops/apps.py

from django.apps import AppConfig


class ShopsConfig(AppConfig):
    name = "shops"

    def ready(self):
        from shops import receivers  # noqa: F401
```

A test shows that the emails leave. It uses `resolver` from [the tests of the pages](testing.md):

```{code-block} python
:caption: shops/test_emails.py

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase

from shops.models import Shop, ShopDomain
from shops.tests import resolver


class EmailTest(TestCase):
    def test_from_connected_to_released(self):
        owner = User.objects.create_user("sara", "sara@example.com")
        domain = ShopDomain.objects.create(shop=Shop.objects.create(title="Books", owner=owner), name="shop.example.com")
        with resolver(
            ("shop.example.com", "CNAME", "customers.yoursaas.example"),
            ("_verify.shop.example.com", "TXT", domain.proof),
        ):
            domain.check_dns()
        with resolver():
            domain.check_dns()
            domain.check_dns()  # still broken, and no second email
        domain.release()
        self.assertEqual(
            [message.subject for message in mail.outbox],
            [
                "shop.example.com is connected",
                "shop.example.com has a problem",
                "shop.example.com is no longer connected",
            ],
        )
        self.assertIn("shop.example.com has no record yet.", mail.outbox[1].body)
```

```console
$ python manage.py test shops.test_emails
Found 1 test(s).
Creating test database for alias 'default'...
System check identified no issues (0 silenced).
.
----------------------------------------------------------------------
Ran 1 test in ...s

OK
Destroying test database for alias 'default'...
```

## In the language of the customer

`domain.messages` speaks the language that is active at that moment. In a cron job that is `LANGUAGE_CODE`, so switch to the one of the
customer around it:

% env: DJANGO_SETTINGS_MODULE=saas.settings
```pycon
>>> from django.utils import translation
>>> from shops.models import ShopDomain
>>> domain = ShopDomain(name="shop.example.com", problems=[{"code": "no_record"}])
>>> with translation.override("ar"):
...     print(domain.messages[0])
لا يوجد سجل للاسم ⁦shop.example.com⁩ بعد. أضف السجل التالي عند مزود الـ DNS.
```

The package speaks English and Arabic. Other languages can be added in your own project: see
[the sentences in another language](../reference/problems.md#in-another-language).
