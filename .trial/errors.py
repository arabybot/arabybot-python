"""The messages that the troubleshooting page quotes, raised for real."""
import os, subprocess, sys

work = "/tmp/errors"
subprocess.run(f"rm -rf {work}; mkdir {work}", shell=True)
run = lambda c, **e: subprocess.run(c, shell=True, cwd=work, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env={**os.environ, **e}).stdout.strip().split("\n")[-1]
print(run("bash $TRY/new_project.sh shop people"))
work += "/shop"
open(work + "/people/models.py", "w").write('''from django.db import models
from django.contrib.postgres.indexes import GinIndex, OpClass
from arabic_search.lookups import Arabic
class Person(models.Model):
    name = models.CharField(max_length=100)
class Other(models.Model):
    name = models.CharField(max_length=100)
    class Meta:
        indexes = [GinIndex(OpClass(Arabic("name"), name="gin_trgm_ops"), name="other_name_arabic")]
''')
run("python manage.py makemigrations people")
print("without the dependency:", run("python manage.py migrate people"))
import re
path = work + "/people/migrations/0001_initial.py"
text = open(path).read()
print("generated:\n" + text)
open(path, "w").write(text.replace("dependencies = [", 'dependencies = [("arabic_search", "0001_initial"),'))
print("without the extension:", run("python manage.py migrate people"))
psql = "psql -q -d shop "
print(run(psql + "-c 'CREATE EXTENSION pg_trgm'"))
print("now:", run("python manage.py migrate people"))
shell = lambda code: run('python manage.py shell -v 0 -c "%s"' % code)
print("nested:", shell("from people.models import *; list(Person.objects.filter(name__arabic__in=Other.objects.values('name')))"))
open(work + "/nested.py", "w").write("""
from people.models import *
Person.objects.create(name="abc")
""")
print("regex:", shell("from people.models import *; Person.objects.create(name='abc'); print(Person.objects.filter(name__arabic__regex=r'^\\D+$').count(), Person.objects.filter(name__regex=r'^\\D+$').count())"))
print("regex annotated:", shell("from people.models import *; from arabic_search.lookups import Arabic; print(Person.objects.annotate(plain=Arabic('name')).filter(plain__regex=r'^\\D+$').count())"))
print("shown:", run("python manage.py showmigrations arabic_search"))
print("plan:", subprocess.run("python manage.py migrate arabic_search zero --plan", shell=True, cwd=work, text=True, stdout=subprocess.PIPE).stdout)
print("drop by hand while used:", run(psql + "-c 'DROP FUNCTION django_arabic_normalize(text)' 2>&1 | head -1"))
print("other database engine:", shell("from arabic_search.lookups import Arabic; Arabic('name').as_mysql(None, None)"))
print("drop while used:", run("python manage.py migrate arabic_search zero"))
print("drop by hand while used:", run(psql + "-c 'DROP FUNCTION django_arabic_normalize(text)' 2>&1 | head -1"))
print(run(psql + "-c \"CREATE ROLE weak LOGIN PASSWORD 'weak'\" -c 'CREATE DATABASE weakdb'"))
print("no right:", run("PGPASSWORD=weak psql -U weak -d weakdb -c 'CREATE EXTENSION postgres_fdw' 2>&1 | head -1"))
print("no right, pg_trgm:", run("PGPASSWORD=weak psql -U weak -d weakdb -c 'CREATE EXTENSION pg_trgm' 2>&1 | head -1"))
print("no right, function:", run("PGPASSWORD=weak psql -U weak -d weakdb -c 'CREATE FUNCTION f() RETURNS int LANGUAGE sql AS $$ select 1 $$' 2>&1 | head -1"))
settings = open(work + "/shop/settings.py").read()
open(work + "/shop/settings.py", "a").write('\nINSTALLED_APPS.remove("arabic_search")\n')
print("app missing:", shell("from people.models import *; list(Person.objects.filter(name__arabic='x'))"))
