"""The same rules as ``text.normalize``, as a PostgreSQL function that an index can use."""

from arabic_search.text import FROM, MARKS, SHAPES, SPACES, TO

NAME = "django_arabic_normalize"

CREATE = f"""
CREATE OR REPLACE FUNCTION {NAME}(text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $function$
  SELECT btrim(regexp_replace(translate(regexp_replace(
      CASE WHEN $1 ~ '[{SHAPES}]' THEN (
        SELECT string_agg(
          CASE WHEN sign ~ '[{SHAPES}]' THEN ltrim(normalize(sign, NFKC), ' ') ELSE sign END, '' ORDER BY at)
        FROM unnest(string_to_array($1, NULL)) WITH ORDINALITY AS signs (sign, at)
      ) ELSE $1 END,
      '[{MARKS}]+', '', 'g'),
      '{FROM}',
      '{TO}'),
    '[{SPACES}]+', ' ', 'g'), ' ')
$function$;
"""

DROP = f"DROP FUNCTION IF EXISTS {NAME}(text);"
