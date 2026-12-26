#!/bin/bash
# The project as the tutorial leaves it, without any rows.
set -e
rm -rf saas; django-admin startproject saas; cd saas; python manage.py startapp shops
python $TRY/files_of.py $TRY/../docs/tutorial.md
python manage.py makemigrations shops > /dev/null; python manage.py migrate > /dev/null; touch records.txt
