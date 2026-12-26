#!/bin/bash
# new_project.sh <project> <app>: a Django project with the app and arabic_search, on SQLite or PostgreSQL
set -e
django-admin startproject "$1" && cd "$1" && python manage.py startapp "$2"
cat >> "$1/settings.py" <<S

INSTALLED_APPS += ["django.contrib.postgres", "arabic_search", "$2"]
S
if [ "$DATABASE" = postgresql ]; then
  psql -q -d postgres -c "DROP DATABASE IF EXISTS $1 WITH (FORCE)" -c "CREATE DATABASE $1"
  cat >> "$1/settings.py" <<S
DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql", "HOST": "127.0.0.1", "NAME": "$1", "USER": "postgres", "PASSWORD": "postgres"}}
S
fi
