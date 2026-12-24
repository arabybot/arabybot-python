import re

from django.db.backends.signals import connection_created
from django.db.models import CharField, TextField, Transform

MARKS = re.compile("[\u0640\u064B-\u0652\u0670]")  # tatweel, vowel signs, small alef
LETTERS = str.maketrans("أإآٱىئؤة٠١٢٣٤٥٦٧٨٩", "ااااييوه0123456789")


def normalize(text):
    return None if text is None else MARKS.sub("", text.lower()).translate(LETTERS)


@CharField.register_lookup
@TextField.register_lookup
class Arabic(Transform):
    lookup_name = "arabic"
    function = "arabic_normalize"
    output_field = TextField()
    bilateral = True  # what is typed gets the same treatment as the column


def teach_sqlite(connection, **kwargs):
    if connection.vendor == "sqlite":
        connection.connection.create_function("arabic_normalize", 1, normalize, deterministic=True)


connection_created.connect(teach_sqlite, dispatch_uid="arabic")
