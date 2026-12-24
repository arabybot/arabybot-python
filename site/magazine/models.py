import os
from arabic_search import normalize
from wagtail.fields import RichTextField
from wagtail.models import Page
from wagtail.rich_text import get_text_for_indexing
from wagtail.search import index


class ArticlePage(Page):
    body = RichTextField(blank=True)

    def arabic_text(self):
        return normalize(f"{self.title} {get_text_for_indexing(self.body)}")

    search_fields = Page.search_fields + [index.SearchField("body")]
    if os.environ.get("WAY") == "fixed":
        search_fields += [index.SearchField("arabic_text"), index.AutocompleteField("arabic_text")]
