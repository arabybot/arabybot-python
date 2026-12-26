# In the database

% fresh
% run: bash $TRY/new_project.sh shop people
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings
% run: python manage.py migrate

## PostgreSQL

The migration `arabic_search.0001_initial` creates this function:

```{sqlfunction}
```

`IMMUTABLE` allows it in an index. It is written in SQL alone, so it needs no extension and no other language in the database.

You can call it from any program that speaks SQL:

```console
$ psql -c "SELECT django_arabic_normalize('أحْمَد  علىّ')"
 django_arabic_normalize 
-------------------------
 احمد علي
(1 row)

```

`pg_dump` puts the function into the dump, in front of the indexes that use it. A dump with such an index was restored into an empty
database in the test of this page:

% run: bash $TRY/dump_restore.sh

PostgreSQL refuses to drop the function as long as an index or a constraint uses it.

The rules of the function and of `normalize` in Python are the same. Both are tested with the same 1,588 texts.

### Several schemas

The function is created in the first schema of the connection's `search_path`, like a table of Django. In a project with one schema for
each customer, run the migration in each of them, or once in a schema that is in everybody's `search_path`.

## SQLite

SQLite has no functions of its own to store. Each time Django opens a connection, the app registers `django_arabic_normalize` on it, and
the migration does nothing.

A search never needs an index here, but it reads the whole table. For some ten thousand names that is not noticeable.

If an index or a constraint uses `Arabic(...)`, other programs can still read the file. Writing to that table from another program
ends with an error, because the function is not known there:

% run: bash $TRY/sqlite_index.sh
```console
$ sqlite3 catalog.sqlite3 "INSERT INTO category (name) VALUES ('كتب')"
Error: in prepare, unknown function: django_arabic_normalize()
...
```

## Names

| | |
| --- | --- |
| App label | `arabic_search` |
| Migration | `0001_initial` |
| Function | `django_arabic_normalize(text)` |
| Lookup | `arabic` |

The app has no models, no tables and no settings.
