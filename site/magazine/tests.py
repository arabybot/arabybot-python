from django.core.management import call_command
from django.test import TestCase
from wagtail.models import Page

from .models import ArticlePage


class ArabicSearch(TestCase):
    def test_every_spelling_finds_the_page(self):
        home = Page.objects.get(depth=2)
        page = ArticlePage(title="أحمد في المدرسة", slug="ahmed")
        page.body = "<p>وصل يوم الأحد.</p>"
        home.add_child(instance=page)
        call_command("update_index", verbosity=0)
        for typed in ["أحمد", "احمد", "أحْمَد", "المدرسة", "مدرسه", "الاحد"]:
            with self.subTest(typed):
                answer = self.client.get("/search/", {"query": typed})
                self.assertContains(answer, page.title)
