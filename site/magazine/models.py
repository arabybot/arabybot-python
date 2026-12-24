import os

from wagtail.blocks import CharBlock, RichTextBlock
from wagtail.fields import RichTextField, StreamField
from wagtail.models import Page
from wagtail.rich_text import get_text_for_indexing
from wagtail.search import index

from .arabic import arabic_words


class ArticlePage(Page):
    body = RichTextField(blank=True)

    def arabic_text(self):
        return arabic_words(f"{self.title} {get_text_for_indexing(self.body)}")

    search_fields = Page.search_fields + [
        index.SearchField("body"),
    ]
    if os.environ.get("WAY") == "fixed":
        search_fields += [
            index.SearchField("arabic_text"),
            index.AutocompleteField("arabic_text"),
        ]


class StoryPage(Page):
    body = StreamField([("heading", CharBlock()), ("paragraph", RichTextBlock())], blank=True)

    def arabic_text(self):
        words = self.body.stream_block.get_searchable_content(self.body)
        return arabic_words(" ".join([self.title, *words]))

    search_fields = Page.search_fields + [
        index.SearchField("body"),
        index.SearchField("arabic_text"),
        index.AutocompleteField("arabic_text"),
    ]
