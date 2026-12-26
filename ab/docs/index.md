---
myst:
  html_meta:
    description: django-arabic-search gives Django a lookup that finds Arabic names in every spelling, on PostgreSQL and SQLite. Tutorial, guides and reference.
---

# django-arabic-search

Arabic names have several correct spellings on a keyboard. One employee types `أحمد`, the next one `احمد`, and a customer pastes
`أحْمَد` from a PDF file. A database compares sign by sign, so a search for one of them misses the others.

This package gives Django a lookup named `arabic` that compares all of them as one spelling:

```python
Customer.objects.filter(name__icontains="احمد")          # finds احمد
Customer.objects.filter(name__arabic__contains="احمد")   # finds احمد, أحمد and أحْمَد
```

The names in your tables stay as people wrote them. Only the comparison changes.

It works on PostgreSQL and SQLite, with Django 5.2 to 6.1.

## Where to begin

- New here: the [tutorial](tutorial.md) builds a small phone book with a search page, from an empty folder. It needs no database
  server.
- You have a project: [install](install.md) it, then take what you need from the guides on the
  [admin](howto/admin.md), [names that may exist once](howto/unique.md), [an index on PostgreSQL](howto/postgresql-index.md),
  [long texts](howto/long-texts.md) and [comparing in Python](howto/python.md).
- You want to know what exactly counts as the same: the [rules](reference/rules.md), sign by sign.
- Something does not work: [troubleshooting](troubleshooting.md).

The same subject in Arabic, with measured times: [the guide to Arabic search in Django](https://arabybot.com/guides/arabic-search-django).

Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. MIT licence.

```{toctree}
:hidden:

tutorial
install
```

```{toctree}
:hidden:
:caption: Guides

howto/admin
howto/unique
howto/postgresql-index
howto/long-texts
howto/python
```

```{toctree}
:hidden:
:caption: Reference

reference/lookup
reference/rules
reference/database
troubleshooting
changelog
```
