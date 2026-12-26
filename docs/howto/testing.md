# Test without the internet

The package asks the DNS in one function, `customer_domains.dns.fetch`. Replace it in your tests, and they are quick and give the same
answer every time.

This is a test for the pages of [the previous guide](connect-page.md). `resolver` is a small DNS that knows only the records you give it:

% cd: saas
```{code-block} python
:caption: shops/tests.py

from unittest import mock
from urllib.parse import parse_qs, urlsplit

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone

from shops.models import Shop, ShopDomain

NUMBERS = {"A": 1, "CNAME": 5, "SOA": 6, "TXT": 16, "AAAA": 28, "CAA": 257}


def resolver(*records):
    """In place of the real resolvers. A record is (name, type, value)."""

    def fetch(url, timeout):
        question = parse_qs(urlsplit(url).query)
        name, asked = question["name"][0], question["type"][0]
        found = [{"type": NUMBERS[kind], "data": value} for owner, kind, value in records if owner == name and kind in (asked, "CNAME")]
        return {"Status": 0, "Answer": found, "Authority": [{"name": "example.com", "type": NUMBERS["SOA"], "data": ""}]}

    return mock.patch("customer_domains.dns.fetch", fetch)


class ConnectTest(TestCase):
    def setUp(self):
        self.shop = Shop.objects.create(title="Sara's bookshop", owner=User.objects.create_user("sara"))
        # Your own name: the middleware answers 404 to Django's usual "testserver".
        self.client.defaults["HTTP_HOST"] = "yoursaas.example"
        self.client.force_login(self.shop.owner)

    def test_the_way_to_a_connected_domain(self):
        with resolver():
            answer = self.client.post("/domains/connect/", {"name": "https://Shop.Example.com/"}, follow=True)
        self.assertContains(answer, "shop.example.com has no record yet")
        self.assertContains(answer, "customers.yoursaas.example")

        domain = ShopDomain.objects.get()
        with resolver(
            ("shop.example.com", "CNAME", "customers.yoursaas.example"),
            ("_verify.shop.example.com", "TXT", domain.proof),
        ):
            answer = self.client.post(f"/domains/{domain.pk}/", follow=True)
        self.assertContains(answer, "Connected.")
        self.assertContains(self.client.get("/", headers={"host": "shop.example.com"}), "Sara")

    def test_a_silent_dns(self):
        with mock.patch("customer_domains.dns.fetch", side_effect=TimeoutError):
            answer = self.client.post("/domains/connect/", {"name": "shop.example.com"}, follow=True)
        self.assertContains(answer, "The DNS did not answer")

    def test_another_customer(self):
        other = Shop.objects.create(title="Omar", owner=User.objects.create_user("omar"))
        domain = ShopDomain.objects.create(shop=other, name="shop.example.com")
        self.assertEqual(self.client.get(f"/domains/{domain.pk}/").status_code, 404)

    def test_a_page_of_a_customer(self):
        # No DNS at all: a row with a date in connected_at is a connected domain.
        ShopDomain.objects.create(shop=self.shop, name="shop.example.com", connected_at=timezone.now())
        self.assertContains(self.client.get("/", headers={"host": "shop.example.com"}), "Sara")
```

```console
$ python manage.py makemigrations shops --name owner --noinput > /dev/null
$ python manage.py test
Found 4 test(s).
Creating test database for alias 'default'...
System check identified no issues (0 silenced).
....
----------------------------------------------------------------------
Ran 4 tests in ...s

OK
Destroying test database for alias 'default'...
```

## Three things to know

- **`testserver` is a stranger.** Django's test client asks for the host `testserver`, which is not one of your names. Either set `HTTP_HOST`
  as above, or add `testserver` to `OWN` in the settings of your tests.
- **The cache stays between tests.** The database is rolled back after each test and the cache is not. A name that gave 404 in one test is
  remembered for `CACHE_SECONDS` in the next one. Call `cache.clear()` in `setUp`, or set `CACHE_SECONDS` to 0 in the settings of your
  tests.
- **Names that end with `.example`, `.test`, `.local` or `.localhost`** cannot be connected, because nobody can own them. Use
  `shop.example.com` and other names under `example.com` for customers.
