#!/bin/bash
# The file that the page's sqlite3 command opens
set -e
python - <<'P'
import sqlite3
from arabic_search import normalize
db = sqlite3.connect("catalog.sqlite3")
db.create_function("django_arabic_normalize", 1, normalize, deterministic=True)
db.execute("CREATE TABLE category (id INTEGER PRIMARY KEY, name TEXT)")
db.execute("CREATE UNIQUE INDEX once ON category (django_arabic_normalize(name))")
db.execute("INSERT INTO category (name) VALUES ('أقلام')")
db.commit()
P
sqlite3 catalog.sqlite3 "SELECT name FROM category"
