set -x
cd "$(dirname "$0")"; R0="$PWD"
python3 --version
for v in 7.4 8.1; do
  python3 -m venv /tmp/v$v; . /tmp/v$v/bin/activate
  pip -q install "wagtail~=$v.0" django-arabic-search 2>&1 | tail -2
  pip list 2>/dev/null | grep -iE '^(wagtail|django|django-arabic-search) '
  mkdir -p /tmp/s$v && cd /tmp/s$v && wagtail start mysite . >/dev/null
  cp "$R0/models.py" home/models.py; cp "$R0/tests.py" home/tests.py
  python manage.py makemigrations home 2>&1 | tail -3
  python manage.py test home 2>&1 | tail -25
  cd /; deactivate
done
true
