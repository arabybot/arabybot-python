"""Adds by program what the page tells the reader to add by hand."""
import sys

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
if "dependencies = [\n    ]" in text:
    text = text.replace("dependencies = [\n    ]", 'dependencies = [\n        ("arabic_search", "0001_initial"),\n    ]')
else:
    text = text.replace("dependencies = [\n", 'dependencies = [\n        ("arabic_search", "0001_initial"),\n')
if "trigram" in sys.argv:
    text = text.replace("operations = [\n", "operations = [\n        TrigramExtension(),\n")
    text = text.replace("from django.db import migrations", "from django.contrib.postgres.operations import TrigramExtension\nfrom django.db import migrations")
open(path, "w", encoding="utf-8").write(text)
print(text)
