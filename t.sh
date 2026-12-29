mkdir -p ../out
O=$PWD/../out
sudo apt-get install -y -q gettext > /dev/null 2>&1
pip install -q uv
curl -s https://pypi.org/pypi/pretix/json | python3 -c "import json,sys; print(sorted(json.load(sys.stdin)['releases'])[-14:])"
one() { # python, pretix spec, name
  local V=/tmp/v-$3
  cp -r pkg /tmp/w-$3
  uv venv -q --seed -p $1 $V
  ( cd /tmp/w-$3 && uv pip install -q -p $V/bin/python "$2" pytest pytest-django pytest-xdist > $O/inst-$3.txt 2>&1; $V/bin/pip install -q --no-build-isolation -e . >> $O/inst-$3.txt 2>&1 || ( uv pip install -q -p $V/bin/python setuptools pretix-plugin-build >> $O/inst-$3.txt 2>&1; $V/bin/pip install -q --no-build-isolation -e . >> $O/inst-$3.txt 2>&1 ); timeout -s KILL 540 $V/bin/python -m pytest -q -n 2 tests > $O/test-$3.txt 2>&1 )
  echo "== $3 $($V/bin/pip list 2>/dev/null | grep -iE '^(pretix|django|arabybot) ' | tr -s ' ' | tr '\n' ',')"; tail -4 $O/inst-$3.txt | cut -c1-300; tail -3 $O/test-$3.txt
}
one 3.11 'pretix==2025.7.*' old &
one 3.13 pretix new &
wait
for f in $O/test-*.txt; do echo "#### $f"; grep -E "^(E  |FAILED|ERROR)" $f | cut -c1-900 | head -60; done
cp -r pkg /tmp/fmt; ( cd /tmp/fmt && uvx black -q . ; uvx isort -q . ; uvx flake8 . ; uvx black --check . ; uvx isort --check . ); cp -r /tmp/fmt $O/fmt
V=/tmp/v-new; cp -r pkg /tmp/b; ( cd /tmp/b && $V/bin/pip install -q build twine > /dev/null 2>&1; $V/bin/python -m build > $O/build.txt 2>&1; tail -2 $O/build.txt; $V/bin/python -m twine check dist/*; unzip -l dist/*.whl | awk '{print $4,$1}'; cp dist/* $O/ )
export PRETIX_CONFIG_FILE=/tmp/pretix.cfg DJANGO_SETTINGS_MODULE=pretix.settings
printf '[pretix]\ninstance_name=Tickets\nurl=http://localhost:8345\ndatadir=/tmp/pdata\n[database]\nbackend=sqlite3\n[django]\ndebug=on\nsecret=only-for-this-trial\n' > $PRETIX_CONFIG_FILE; mkdir -p /tmp/pdata
$V/bin/pip uninstall -q -y pretix-arabybot; $V/bin/pip install -q /tmp/b/dist/*.whl
cd /tmp; $V/bin/python -m pretix migrate > $O/migrate.txt 2>&1; tail -3 $O/migrate.txt
$V/bin/pip install -q playwright; $V/bin/playwright install --with-deps chromium > /dev/null 2>&1
( nohup $V/bin/python $GITHUB_WORKSPACE/shot/serve.py > $O/serve.txt 2>&1 & ); sleep 25
timeout 150 $V/bin/python $GITHUB_WORKSPACE/shot/shots.py $O; tail -25 $O/serve.txt | cut -c1-300; grep SENT $O/serve.txt
true
