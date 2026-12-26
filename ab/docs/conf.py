"""Builds the documentation: sphinx-build -W --keep-going docs docs/_build"""

import os
import re
import unicodedata
from pathlib import Path

import django
from django.conf import settings
from docutils import nodes
from sphinx.util.docutils import SphinxDirective

settings.configure()
django.setup()

from arabic_search import sql, text  # noqa: E402

project = "django-arabic-search"
author = "ArabyBot"
copyright = "ArabyBot, MIT licence"
pyproject = (Path(__file__).parent.parent / "pyproject.toml").read_text(encoding="utf-8")
release = re.search(r'^version = "(.+)"$', pyproject, re.MULTILINE)[1]

extensions = ["myst_parser", "sphinx.ext.autodoc", "sphinx.ext.intersphinx"]
myst_heading_anchors = 3
myst_enable_extensions = ["colon_fence", "deflist"]
exclude_patterns = ["_build"]
nitpicky = True
nitpick_ignore = [("py:class", "django.db.models.expressions.Transform")]
autodoc_typehints = "signature"
intersphinx_mapping = {"python": ("https://docs.python.org/3", None)}

html_theme = "furo"
html_title = "django-arabic-search documentation"
linkcheck_ignore = [r"http://127\.0\.0\.1"]

html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "https://arabybot.com/docs/django-arabic-search/")
html_static_path = ["_static"]
html_css_files = ["bidi.css"]
html_show_sourcelink = False
html_copy_source = False
html_theme_options = {
    "source_repository": "https://github.com/arabybot/django-arabic-search/",
    "source_branch": "main",
    "source_directory": "docs/",
    "light_css_variables": {"color-brand-primary": "#5b2bcb", "color-brand-content": "#5b2bcb", "color-brand-visited": "#7a5cc0"},
    "dark_css_variables": {"color-brand-primary": "#c3abff", "color-brand-content": "#c3abff", "color-brand-visited": "#a99bd0"},
    "footer_icons": [{"name": "ArabyBot", "url": "https://arabybot.com/?lang=en", "html": "arabybot.com", "class": ""}],
}


def readable(sign):
    return f"{sign} U+{ord(sign):04X} {unicodedata.name(sign).lower()}"


def spans(pattern):
    """`\\u064B-\\u065F\\u0670` as pairs of the first and the last sign."""
    return [
        (int(first, 16), int(last or first, 16))
        for first, last in re.findall(r"\\u([0-9A-Fa-f]{4})(?:-\\u([0-9A-Fa-f]{4}))?", pattern)
    ]


class Letters(SphinxDirective):
    """The table of `LETTERS`, read from the code."""

    def run(self):
        rows = ["| Written | Compared as |", "| --- | --- |"]
        rows += [f"| {readable(old)} | {readable(new)} |" for new, olds in text.LETTERS.items() for old in olds]
        return self.parse_text_to_nodes("\n".join(rows))


class Spans(SphinxDirective):
    """The signs of one of the patterns in `text.py`."""

    required_arguments = 1

    def run(self):
        rows = ["| From | To | First sign |", "| --- | --- | --- |"]
        for first, last in spans(getattr(text, self.arguments[0])):
            name = unicodedata.name(chr(first), "control character").lower()
            rows.append(f"| U+{first:04X} | {f'U+{last:04X}' if last != first else ''} | {name} |")
        return self.parse_text_to_nodes("\n".join(rows))


class Function(SphinxDirective):
    """The function that the migration creates."""

    def run(self):
        code = sql.CREATE.strip()
        return [nodes.literal_block(code, code, language="postgresql")]


def setup(app):
    app.add_directive("sqlfunction", Function)
    app.add_directive("letters", Letters)
    app.add_directive("spans", Spans)
