from unittest import skipUnless

from django.db import connection
from django.test import TestCase

from arabic_search import normalize

WORDS = "المدرسة مدرسة المدرسه مدرسه مدارس بالمدرسة والمدرسة أحمد احمد القاهرة القاهره قاهره مكتبة المكتبه مكتبه سيارات السيارة سياره المستشفى مستشفي مستشفى مؤسسة المؤسسات موسسه"


@skipUnless(connection.vendor == "postgresql", "PostgreSQL")
class Words(TestCase):
    def test_words(self):
        with connection.cursor() as cursor:
            for word in WORDS.split():
                cursor.execute("SELECT to_tsvector('arabic', %s)::text, to_tsvector('arabic', %s)::text", [word, normalize(word)])
                a, b = cursor.fetchone()
                print("W", *(ascii(x) for x in (word, a, b)))
        self.fail("shown")
