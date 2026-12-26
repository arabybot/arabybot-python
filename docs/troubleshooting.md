# Troubleshooting

% fresh
% run: bash $TRY/new_project.sh shop people
% cd: shop
% env: DJANGO_SETTINGS_MODULE=shop.settings

## `Unsupported lookup 'arabic' for CharField or join on the field not permitted.`

`"arabic_search"` is missing in `INSTALLED_APPS`, or the settings file you changed is not the one that is running. The lookup is
registered when the app starts.

## `function django_arabic_normalize(character varying) does not exist`

PostgreSQL does not have the function. There are three usual reasons:

- The migration did not run on this database. `python manage.py showmigrations arabic_search` should show `[X] 0001_initial`.
- It happens during `migrate`, on your own migration with an index or a constraint. Add `("arabic_search", "0001_initial")` to the
  `dependencies` of that migration. [Here is an example](howto/postgresql-index.md#the-migration).
- It happens only in tests, and your test settings switch migrations off with `MIGRATION_MODULES`. Leave `arabic_search` out of that list.

If the migration ran and the message stays, the function is in a schema that is not in the connection's `search_path`.

## `no such function: django_arabic_normalize`, or `unknown function`

This is SQLite, and the connection was not opened by Django. The `sqlite3` program and Python's `sqlite3` module do not know the function.
See [SQLite](reference/database.md#sqlite).

## `operator class "gin_trgm_ops" does not exist for access method "gin"`

The extension `pg_trgm` is not switched on. Put `TrigramExtension()` in front of the operation that adds the index.

## `permission denied to create extension "pg_trgm"`

Your database user may not create extensions. Ask whoever runs the database for `CREATE EXTENSION pg_trgm;`, once in this database. Then
run `migrate` again. `TrigramExtension()` can stay in the migration, because it does nothing when the extension is there.

## `Bilateral transformations on nested querysets are not implemented.`

`name__arabic__in` was given a queryset. [Use `Exists`](reference/lookup.md#what-it-does-not-do), or turn the queryset into a list.

## `django-arabic-search works on PostgreSQL and SQLite.`

The project uses MySQL, MariaDB or Oracle.

## The index is not used

`print(queryset.explain())` shows `Seq Scan`. Look at [the list of reasons](howto/postgresql-index.md#see-that-it-is-used). The usual one
is a search with fewer than three letters.

## It finds too much

`ة` and `ه` count as the same, and so do `ى` and `ي`. [The rules](reference/rules.md#what-can-surprise-you) explain which words meet that
way. There is no setting to switch one of them off, because an index in the database has to follow the same rules as the query.

## It does not find a name that is there

- Look for a missing or an additional space: `عبد الله` and `عبدالله` are different.
- Look for a typing mistake. `annotate(plain=Arabic("name")).values("name", "plain")` shows what is really compared.

## Something else

[Open an issue](https://github.com/arabybot/django-arabic-search/issues) with the text you searched for, the text it should have found,
and the versions of Django and of the database.
