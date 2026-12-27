"""Builds the documentation: python docs/pictures.py && sphinx-build -W --keep-going docs docs/_build"""

import os
import re
from pathlib import Path

project = "mpl-arabic"
author = "ArabyBot"
copyright = "ArabyBot, MIT licence"
pyproject = (Path(__file__).parent.parent / "pyproject.toml").read_text(encoding="utf-8")
release = re.search(r'^version = "(.+)"$', pyproject, re.MULTILINE)[1]

extensions = ["myst_parser", "sphinx.ext.autodoc", "sphinx.ext.napoleon", "sphinx.ext.intersphinx"]
myst_heading_anchors = 3
myst_enable_extensions = ["colon_fence", "attrs_inline"]
exclude_patterns = ["_build"]
autodoc_typehints = "none"
autodoc_member_order = "bysource"
default_role = "literal"
intersphinx_mapping = {
    "python": ("https://docs.python.org/3", None),
    "matplotlib": ("https://matplotlib.org/stable/", None),
}

html_theme = "furo"
html_title = "mpl-arabic documentation"
html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "https://arabybot.com/docs/mpl-arabic/")
html_static_path = ["_static"]
html_css_files = ["bidi.css"]
html_show_sourcelink = False
html_copy_source = False
html_theme_options = {
    "source_repository": "https://github.com/arabybot/mpl-arabic/",
    "source_branch": "main",
    "source_directory": "docs/",
    "light_css_variables": {"color-brand-primary": "#5b2bcb", "color-brand-content": "#5b2bcb", "color-brand-visited": "#7a5cc0"},
    "dark_css_variables": {"color-brand-primary": "#c3abff", "color-brand-content": "#c3abff", "color-brand-visited": "#a99bd0"},
    "footer_icons": [{"name": "ArabyBot", "url": "https://arabybot.com/?lang=en", "html": "arabybot.com", "class": ""}],
}
