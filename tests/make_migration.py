"""Writes the shop's migration with makemigrations, as a project would, and adds the line the readme asks for."""

import os
from pathlib import Path

import django
from django.core.management import call_command

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "tests.settings")
django.setup()
call_command("makemigrations", "shop")
[file] = (Path(__file__).parent / "shop" / "migrations").glob("0001_*.py")
text = file.read_text(encoding="utf-8")
text = text.replace("dependencies = [", 'dependencies = [("arabic_search", "0001_initial"),')
if os.environ.get("DATABASE") == "postgresql":
    text = text.replace("operations = [", "operations = [django.contrib.postgres.operations.TrigramExtension(),", 1)
    text = "import django.contrib.postgres.operations\n" + text
file.write_text(text, encoding="utf-8")
print(text)  # noqa: T201
