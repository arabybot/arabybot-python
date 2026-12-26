#!/bin/bash
# A table with a trigram index and a unique constraint, dumped and restored
set -e
psql -q -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS pg_trgm" -c "CREATE TABLE names (name text)" \
  -c "INSERT INTO names SELECT 'أحمد ' || n FROM generate_series(1, 5000) n" \
  -c "CREATE INDEX names_trgm ON names USING gin (django_arabic_normalize(name) gin_trgm_ops)" \
  -c "CREATE UNIQUE INDEX names_once ON names (django_arabic_normalize(name))"
psql -q -d postgres -c "DROP DATABASE IF EXISTS copy" -c "CREATE DATABASE copy"
docker exec "$POSTGRES" pg_dump -U postgres shop > /tmp/dump.sql
psql -q -d copy -v ON_ERROR_STOP=1 -f /tmp/dump.sql > /dev/null
psql -At -d copy -c "SELECT count(*) FROM names WHERE django_arabic_normalize(name) LIKE '%احمد 4999%'" -c "SELECT count(*) FROM pg_indexes WHERE tablename = 'names'"
