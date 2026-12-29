"""Builds the documentation: sphinx-build -W --keep-going docs docs/_build"""

import os
import re
import tomllib
from pathlib import Path

from sphinx.util.docutils import SphinxDirective

import arabybot

project = "ArabyBot for Python"
author = "ArabyBot"
copyright = "ArabyBot, MIT licence"
release = tomllib.loads((Path(__file__).parent.parent / "pyproject.toml").read_text(encoding="utf-8"))["project"]["version"]

extensions = ["myst_parser", "sphinx.ext.autodoc", "sphinx.ext.napoleon", "sphinx.ext.intersphinx"]
myst_heading_anchors = 3
myst_enable_extensions = ["colon_fence", "deflist"]
exclude_patterns = ["_build"]
autodoc_member_order = "bysource"
autodoc_typehints = "signature"
autodoc_preserve_defaults = True
python_maximum_signature_line_length = 90
intersphinx_mapping = {"python": ("https://docs.python.org/3", None)}

html_theme = "furo"
html_title = "ArabyBot for Python"
linkcheck_ignore = [r"http://127\.0\.0\.1"]

html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "")
html_static_path = ["_static"]
html_css_files = ["bidi.css"]
html_show_sourcelink = False
html_theme_options = {
    "source_repository": "https://github.com/arabybot/arabybot-python/",
    "source_branch": "main",
    "source_directory": "docs/",
}


class OwnCodes(SphinxDirective):
    """The codes that the package makes itself, a line each: "CODE: text". The build stops when the code has others."""

    has_content = True

    def run(self):
        text = dict(line.split(": ", 1) for line in self.content if line.strip())
        # File by file: a match must not run from the end of one file into the next.
        sources = [p.read_text(encoding="utf-8") for p in Path(arabybot.__file__).parent.glob("*.py")]
        code = {c for s in sources for c in re.findall(r'ArabyBotError\((?:[^"]|"(?![A-Z_]+")[^"]*")*"([A-Z_]+)"', s)} - {"ERROR"}
        if set(text) != code:
            raise self.error(f"the page and the code differ in {sorted(set(text) ^ code)}")
        return self.parse_text_to_nodes("\n".join(["| `code` | What happened |", "| --- | --- |"] + [f"| `{k}` | {v} |" for k, v in text.items()]))


class Statuses(SphinxDirective):
    """`ORDER_STATUSES`, with what each one can become. A line each: "new: confirmed, cancelled"."""

    has_content = True

    def run(self):
        moves = dict(line.split(":", 1) for line in self.content if line.strip())
        if tuple(moves) != arabybot.ORDER_STATUSES:
            raise self.error(f"the page has {tuple(moves)}, the code {arabybot.ORDER_STATUSES}")
        rows = [f"| `{k}` | " + (", ".join(f"`{part.strip()}`" for part in v.split(",")) if v.strip() else "") + " |" for k, v in moves.items()]
        return self.parse_text_to_nodes("\n".join(["| Status | Can become |", "| --- | --- |", *rows]))


def setup(app):
    app.add_directive("own-codes", OwnCodes)
    app.add_directive("order-statuses", Statuses)
