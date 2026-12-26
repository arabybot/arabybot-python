import json
from pathlib import Path
from unittest import skipUnless

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.test import TestCase, TransactionTestCase

from arabic_search import normalize
from arabic_search.sql import NAME
from tests.shop.models import Coupon, Customer

CASES = json.loads((Path(__file__).parent / "cases.json").read_text(encoding="utf-8"))
postgresql = skipUnless(connection.vendor == "postgresql", "PostgreSQL")


class Rules(TestCase):
    def test_python(self):
        for written, expected in CASES:
            self.assertEqual(normalize(written), expected, ascii(written))
        self.assertIsNone(normalize(None))

    def test_database(self):
        with connection.cursor() as cursor:
            for written, expected in CASES:
                cursor.execute(f"SELECT {NAME}(%s)", [written])
                self.assertEqual(cursor.fetchone()[0], expected, ascii(written))
            cursor.execute(f"SELECT {NAME}(NULL)")
            self.assertIsNone(cursor.fetchone()[0])


class Search(TestCase):
    @classmethod
    def setUpTestData(cls):
        for name in ["أحمد علي", "احمد على", "أحْمَد  عليّ", "فاطمة الزهراء", "مؤمن رضا", "Ahmed Ali", "100% خصم"]:
            Customer.objects.create(name=name, notes=f"طلب {name}")

    def names(self, **lookup):
        return sorted(Customer.objects.filter(**lookup).values_list("name", flat=True))

    def test_what_django_does_alone(self):
        self.assertEqual(self.names(name__icontains="احمد"), ["احمد على"])

    def test_contains(self):
        every = sorted(["أحمد علي", "احمد على", "أحْمَد  عليّ"])
        for typed in ["احمد", "أحمد", "أحْمَد", "احمد علي", "حمد عل"]:
            self.assertEqual(self.names(name__arabic__contains=typed), every, typed)
        self.assertEqual(self.names(name__arabic__contains="فاطمه"), ["فاطمة الزهراء"])
        self.assertEqual(self.names(name__arabic__contains="مومن"), ["مؤمن رضا"])
        self.assertEqual(self.names(name__arabic__contains="AHMED"), ["Ahmed Ali"])
        self.assertEqual(self.names(name__arabic__contains="١٠٠"), ["100% خصم"])

    def test_signs_that_like_uses(self):
        self.assertEqual(self.names(name__arabic__contains="0% خ"), ["100% خصم"])
        self.assertEqual(self.names(name__arabic__contains="%"), ["100% خصم"])
        self.assertEqual(self.names(name__arabic__contains="_"), [])

    def test_other_lookups(self):
        self.assertEqual(len(self.names(name__arabic="احمد علي")), 3)
        self.assertEqual(len(self.names(name__arabic__startswith="احمد")), 3)
        self.assertEqual(len(self.names(name__arabic__in=["أحمد على", "فاطمه الزهراء"])), 4)
        self.assertEqual(len(self.names(notes__arabic__contains="طلب احمد")), 3)

    def test_admin(self):
        user = get_user_model().objects.create_superuser("admin", "admin@example.com", "x")
        self.client.force_login(user)
        for typed, found in (("احمد", 3), ("علي احمد", 3), ("فاطمه", 1), ("سعاد", 0)):
            page = self.client.get("/admin/shop/customer/", {"q": typed})
            self.assertEqual(page.status_code, 200)
            self.assertEqual(page.context["cl"].result_count, found, typed)

    def test_unique(self):
        Coupon.objects.create(code="عيد الأضحى")
        with self.assertRaises(ValidationError):
            Coupon(code="عيد الاضحي").full_clean()
        with self.assertRaises(IntegrityError), transaction.atomic():
            Coupon.objects.create(code="عيد الاضحي")

    def test_no_changes_left_for_makemigrations(self):
        call_command("makemigrations", "--check", "--dry-run", verbosity=0)


class Index(TransactionTestCase):
    @postgresql
    def test_indexes_are_used(self):
        people = ["محمد حسن", "سارة سالم", "منى خالد", "يوسف كريم"]
        Customer.objects.bulk_create(Customer(name=f"{people[i % 4]} {i}") for i in range(20_000))
        Customer.objects.create(name="أُسامة إبراهيم")
        with connection.cursor() as cursor:
            cursor.execute("ANALYZE shop_customer")
        contains = Customer.objects.filter(name__arabic__contains="اسامه")
        exact = Customer.objects.filter(name__arabic="اسامه ابراهيم")
        self.assertIn("customer_name_contains", contains.explain())
        self.assertIn("customer_name_arabic", exact.explain())
        self.assertEqual([contains.count(), exact.count()], [1, 1])

    @postgresql
    def test_full_text(self):
        from django.contrib.postgres.search import SearchQuery, SearchVector

        Customer.objects.create(name="خبر", notes="افتتاح المدرسة الجديدة في القاهرة")
        rows = Customer.objects.annotate(words=SearchVector("notes", config="arabic"))
        typed = ["مدرسة", "المدرسة", "مدرسه", "المدرسه"]
        found = [word for word in typed if rows.filter(words=SearchQuery(word, config="arabic")).exists()]
        self.assertEqual(found, ["مدرسة", "المدرسة", "مدرسه"])  # the stemmer keeps the last letter of المدرسه
        self.assertEqual(Customer.objects.filter(notes__arabic__contains="المدرسه").count(), 1)

    @postgresql
    def test_the_migration_goes_back(self):
        call_command("migrate", "shop", "zero", verbosity=0)
        call_command("migrate", "arabic_search", "zero", verbosity=0)
        with connection.cursor() as cursor:
            cursor.execute("SELECT to_regproc(%s)", [NAME])
            self.assertIsNone(cursor.fetchone()[0])
        call_command("migrate", verbosity=0)
