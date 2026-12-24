from django.db import migrations

CREATE = r"""
CREATE FUNCTION arabic_normalize(text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$
  SELECT translate(
    regexp_replace(lower($1), '[\u0640\u064B-\u0652\u0670]', '', 'g'),
    'أإآٱىئؤة٠١٢٣٤٥٦٧٨٩',
    'ااااييوه0123456789')
$$;
"""


def create(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(CREATE)


def drop(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("DROP FUNCTION arabic_normalize(text)")


class Migration(migrations.Migration):
    dependencies = []
    operations = [migrations.RunPython(create, drop)]
