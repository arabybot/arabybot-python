from django.core.management import call_command
from django.test import TestCase
from wagtail.models import Page
from arabic_search import normalize
from home.models import ArticlePage

class T(TestCase):
    def test_it(self):
        root = Page.objects.get(depth=1)
        for i, (a, b) in enumerate([("أحمد زويل", "<p>وُلِد في دمنهور</p>"), ("القاهرة", "<p>مدينة</p>")]):
            root.add_child(instance=ArticlePage(title=a, slug=f"p{i}", body=b))
        call_command("update_index", verbosity=0)
        for query, want in (("احمد", "أحمد زويل"), ("ولد", "أحمد زويل"), ("القاهره", "القاهرة")):
            plain = [p.title for p in ArticlePage.objects.live().search(query)]
            got = [p.title for p in ArticlePage.objects.live().search(normalize(query))]
            print("CASE", ascii(query), "plain", len(plain), "with", len(got), got == [want])
            self.assertEqual(got, [want])
