from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase, TransactionTestCase

from .arabic import normalize
from .models import Customer


class ArabicSearch(TestCase):
    def test_every_spelling_finds_the_same_people(self):
        for name in ["أحمد علي", "احمد على", "أحْمَد عليّ", "فاطمة سعيد"]:
            Customer.objects.create(name=name)
        for typed in ["احمد", "أحمد", "أحْمَد", "احمد علي"]:
            with self.subTest(typed):
                self.assertEqual(Customer.objects.filter(name__arabic__contains=typed).count(), 3)
        self.assertEqual(Customer.objects.filter(name__icontains="احمد").count(), 1)

    def test_python_and_the_database_agree(self):
        letters = "".join(map(chr, range(0x600, 0x700)))
        with connection.cursor() as cursor:
            cursor.execute("SELECT arabic_normalize(%s)", [letters])
            self.assertEqual(cursor.fetchone()[0], normalize(letters))

    def test_admin(self):
        Customer.objects.create(name="مؤمن رضا")
        self.client.force_login(get_user_model().objects.create_superuser("a", "a@example.com", "x"))
        page = self.client.get("/admin/people/customer/", {"q": "مومن"})
        self.assertEqual(page.context["cl"].result_count, 1)


class Speed(TransactionTestCase):
    def test_the_index_is_used(self):
        first = ["محمد", "سارة", "منى", "يوسف", "خالد", "هبة", "كريم", "نورا"]
        last = ["حسن", "سالم", "رضا", "جمال", "عثمان", "فؤاد", "شريف"]
        Customer.objects.bulk_create(
            (Customer(name=f"{first[i % 8]} {last[i % 7]} {i}") for i in range(200_000)), batch_size=5000)
        Customer.objects.create(name="أسامة إبراهيم")
        with connection.cursor() as cursor:
            cursor.execute("VACUUM ANALYZE people_customer")
        found = Customer.objects.filter(name__arabic__contains="اسامه")
        plain = Customer.objects.filter(name__icontains="أسامة")
        for q in (found, plain):
            print([l for l in (q.explain(analyze=True), q.explain(analyze=True))[1].split("\n") if "Scan" in l or "Time" in l])
        with connection.cursor() as cursor:
            cursor.execute("SET enable_bitmapscan = off")
            print("no index", [l for l in found.explain(analyze=True).split("\n") if "Scan" in l or "Time" in l])
            cursor.execute("SET enable_bitmapscan = on")
        self.assertIn("customer_name_arabic", found.explain())
        self.assertEqual(found.count(), 1)
