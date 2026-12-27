import django
from django.conf import settings
settings.configure(INSTALLED_APPS=["arabic_search"],DATABASES={"default":{"ENGINE":"django.db.backends.sqlite3","NAME":":memory:"}},DEFAULT_AUTO_FIELD="django.db.models.AutoField")
django.setup()
from django.db import connection,models
from django.core.management import call_command
class Customer(models.Model):
    name=models.CharField(max_length=80)
    class Meta: app_label="arabic_search"
call_command("migrate","arabic_search",verbosity=0)
with connection.schema_editor() as e: e.create_model(Customer)
for n in ("أحمد علي","احمد على","أحْمَد  عليّ","محمد"): Customer.objects.create(name=n)
print(django.get_version())
print("icontains",[c.name for c in Customer.objects.filter(name__icontains="احمد")])
print("arabic",[c.name for c in Customer.objects.filter(name__arabic__contains="احمد")])
print("arabic exact",[c.name for c in Customer.objects.filter(name__arabic="احمد علي")])
