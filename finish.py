# makemigrations, then the two lines of the article
import pathlib, subprocess, sys
subprocess.run([sys.executable, "manage.py", "makemigrations", "people", "-n", "customer"], check=True)
f = pathlib.Path("people/migrations/0002_customer.py"); t = f.read_text()
t = t.replace("from django.db import migrations, models", "from django.contrib.postgres.operations import TrigramExtension\nfrom django.db import migrations, models", 1)
t = t.replace("operations = [", "operations = [\n        TrigramExtension(),", 1)
f.write_text(t); print(t)
