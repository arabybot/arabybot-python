export O=$PWD/../out; mkdir -p $O/s
docker run --rm -v $PWD/w:/w -v $O:/o python:3.14-slim sh -c "cp -r /w /tmp/w; cd /tmp/w; pip install -q '/tmp/w[hijri]' -r docs/requirements.txt pytest babel pandas seaborn ruff build twine 2>&1 | grep -i error; python -m pytest -q 2>&1 | tail -30; ruff check . | tail -30; ruff format --diff . 2>&1 | tail -60; python -W error::DeprecationWarning docs/pictures.py; cp docs/images/*.png /o/s/; sphinx-build -q -W --keep-going -b dirhtml docs docs/_build 2>&1 | tail -20; tar czf /o/s/docs.tgz -C docs/_build .; python -m build 2>&1 | tail -2; twine check --strict dist/*; tar tzf dist/*.tar.gz | head -40; python - <<'P'
from matplotlib import font_manager, ft2font
for font in sorted(font_manager.fontManager.ttflist, key=lambda font: font.name):
    if 0x0628 in ft2font.FT2Font(font.fname).get_charmap(): print(font.name)
P
" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; ls -la $O/s; true
