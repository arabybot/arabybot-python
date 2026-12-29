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
for f in $O/test-*.txt; do echo "#### $f"; grep -E "^(E  |FAILED|ERROR)" $f | cut -c1-300 | head -60; done
uvx flake8 pkg --config pkg/setup.cfg | head -20; cd pkg; uvx isort --check --diff . | head -40; uvx black --check . 2>&1 | tail -12
true
