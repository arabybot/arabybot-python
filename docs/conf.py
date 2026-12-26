"""Builds the documentation: sphinx-build -W --keep-going docs docs/_build"""

import os
import re
import tomllib
from pathlib import Path

import django
from django.conf import settings
from sphinx.util.docutils import SphinxDirective

settings.configure(INSTALLED_APPS=["customer_domains"], CUSTOMER_DOMAINS={}, USE_I18N=False)
django.setup()

from customer_domains import checks, conf, messages, models, names  # noqa: E402

project = "django-customer-domains"
author = "ArabyHost"
copyright = "ArabyHost, MIT licence"
release = tomllib.loads((Path(__file__).parent.parent / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]

extensions = ["myst_parser", "sphinx.ext.autodoc", "sphinx.ext.intersphinx"]
myst_heading_anchors = 3
myst_enable_extensions = ["colon_fence", "deflist"]
exclude_patterns = ["_build"]
nitpicky = True
autodoc_typehints = "none"
intersphinx_mapping = {"python": ("https://docs.python.org/3", None)}

html_theme = "furo"
html_title = "django-customer-domains"
linkcheck_ignore = [r"http://(127\.0\.0\.1|localhost)", r"(?i)https://shop\.example\.com"]

html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "")
html_show_sourcelink = False
html_theme_options = {
    "source_repository": "https://github.com/arabyhost/django-customer-domains/",
    "source_branch": "main",
    "source_directory": "docs/",
}

NAME_CODES = ["empty", "address", "one_label", "private", "invalid", "reserved"]


def shown(value):
    """A default as somebody would write it in the settings."""
    if value == conf.DEFAULTS["RELEASE_AFTER"]:
        return f"`timedelta(days={value.days})`"
    if isinstance(value, tuple) and value:
        return "<br>".join(f"`{part}`" for part in value)
    return "" if value in (None, "", ()) else f"`{value}`"


def in_the_code(kind):
    """What a page has to describe, read from the package: a name for each row, and the cell the code itself fills."""
    if kind == "settings":
        return {name: shown(value) for name, value in conf.DEFAULTS.items()}
    if kind == "problems":
        return {code: messages.say(code, "shop.example.com", ["192.0.2.7"]) for code in messages.TEXTS if code not in NAME_CODES}
    if kind == "names":
        return {code: messages.say(code) for code in NAME_CODES}
    if kind == "fields":
        return {f.name: type(f).__name__ for f in models.CustomerDomain._meta.local_fields}
    source = Path(checks.__file__).read_text(encoding="utf-8")
    return dict.fromkeys(sorted(re.findall(r'id="customer_domains\.(\w+)"', source)), "")


class FromTheCode(SphinxDirective):
    """A table whose rows are written on the page, a line each: "name: text". The build stops when the code has other names."""

    required_arguments = 1
    final_argument_whitespace = True
    has_content = True

    def run(self):
        kind, _, heads = self.arguments[0].partition(" ")
        code = in_the_code(kind)
        text = dict(line.split(": ", 1) for line in self.content if line.strip())
        if set(text) != set(code):
            raise self.error(f"{kind}: the page and the code differ in {sorted(set(text) ^ set(code))}")
        filled = any(code.values())
        rows = [f"| {heads} |", "| " + " | ".join("---" for _ in heads.split("|")) + " |"]
        rows += [f"| `{name}` | " + (f"{code[name]} | " if filled else "") + f"{text[name]} |" for name in code]
        return self.parse_text_to_nodes("\n".join(rows))


def setup(app):
    # Every code that names.py can raise has to be in the list above.
    raised = set(re.findall(r'BadName\("(\w+)"\)', Path(names.__file__).read_text(encoding="utf-8")))
    assert raised <= set(NAME_CODES), raised
    app.add_directive("from-the-code", FromTheCode)
