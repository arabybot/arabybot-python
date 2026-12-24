from django.core.management import call_command
from django.test import TestCase
from wagtail.models import Page

from .models import ArticlePage, StoryPage


class ArabicSearch(TestCase):
    def test_every_spelling_finds_the_page(self):
        home = Page.objects.get(depth=2)
        home.add_child(instance=ArticlePage(title="أحمد في المدرسة", slug="ahmed", body="<p>وصل يوم الأحد.</p>"))
        call_command("update_index", verbosity=0)
        for typed in ["أحمد", "احمد", "أحْمَد", "المدرسة", "مدرسه", "الاحد"]:
            with self.subTest(typed):
                self.assertContains(self.client.get("/search/", {"query": typed}), "أحمد في المدرسة")

    def test_stream(self):
        home = Page.objects.get(depth=2)
        home.add_child(instance=StoryPage(title="قصة", slug="story", body=[("heading", "رحلة إلى الأقصر"), ("paragraph", "<p>معبد <b>الكرنك</b> ليلًا</p>")]))
        call_command("update_index", verbosity=0)
        for typed in ["الاقصر", "أقصر", "كرنك", "رحله", "قصه"]:
            with self.subTest(typed):
                self.assertContains(self.client.get("/search/", {"query": typed}), "قصة")

    def test_saved_without_command(self):
        home = Page.objects.get(depth=2)
        with self.captureOnCommitCallbacks(execute=True):
            home.add_child(instance=ArticlePage(title="إبراهيم", slug="ibrahim"))
        self.assertContains(self.client.get("/search/", {"query": "ابراهيم"}), "إبراهيم")

    def test_admin(self):
        from django.contrib.auth import get_user_model
        Page.objects.get(depth=2).add_child(instance=ArticlePage(title="فاطمة", slug="fatma"))
        call_command("update_index", verbosity=0)
        self.client.force_login(get_user_model().objects.create_superuser("a", "a@example.com", "a"))
        self.assertContains(self.client.get("/admin/pages/search/", {"q": "فاطمه"}), "فاطمة")
