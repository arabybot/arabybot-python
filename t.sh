mkdir -p ../out
O=$PWD/../out
exec > >(tee $O/sum.txt) 2>&1
which uv || pip install -q uv
export PATH=$HOME/.local/bin:$PATH
one() { # python, snakemake
  local N=py$1-$2 V=/tmp/v-$1-$2
  uv venv -q --seed -p $1 $V
  local S=snakemake; [ $2 != new ] && S="snakemake==$2"
  uv pip install -q -p $V/bin/python "$S" pytest ./pkg > $O/inst-$N.txt 2>&1
  uv pip list -p $V/bin/python 2>/dev/null | grep -i snakemake > $O/ver-$N.txt
  ( mkdir -p /tmp/w-$N && cp -r pkg/tests pkg/pyproject.toml /tmp/w-$N/ && cd /tmp/w-$N && timeout 600 $V/bin/python -m pytest -q tests > $O/test-$N.txt 2>&1 )
  echo "== $N: $(tr '\n' ' ' < $O/ver-$N.txt)"; tail -2 $O/test-$N.txt | cut -c1-300
}
one 3.11 9.12.0 &
one 3.13 new &
one 3.14 new &
wait
cd pkg
uvx ruff check . ; uvx ruff format --check .
uvx --from build pyproject-build -q && uvx twine check dist/*
/tmp/v-3.13-new/bin/python -m snakemake --help | grep -A60 arabybot | head -60 > $O/help.txt
for f in $O/test-*.txt; do echo "#### $f"; grep -E "^(E  |FAILED|ERROR)" $f | cut -c1-400 | head -40; done
cp dist/* $O/
true
