from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase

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

    def test_the_index_is_used(self):
        Customer.objects.bulk_create(Customer(name=f"محمد حسن {i}") for i in range(20_000))
        Customer.objects.create(name="أسامة إبراهيم")
        with connection.cursor() as cursor:
            cursor.execute("ANALYZE people_customer")
        found = Customer.objects.filter(name__arabic__contains="اسامه")
        plan = found.explain(analyze=True)
        plain = Customer.objects.filter(name__icontains="أسامة").explain(analyze=True)
        print(plan, plain, sep="\n---\n")
        self.assertIn("customer_name_arabic", plan)
        self.assertEqual(found.count(), 1)
