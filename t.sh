set -x
O=$PWD/../out; cd m; git init -q .; git add -A >/dev/null; git -c user.name=t -c user.email=t@t commit -qm t
sudo apt-get update -q >/dev/null; sudo apt-get install -y -q nasm libgl1 libfuzzy-dev libpoppler-cpp-dev libpoppler-cpp0v5 libzbar0 tesseract-ocr libjpeg-dev >/dev/null 2>&1
pip install --break-system-packages -q uv 2>&1 | tail -2; export PATH=$HOME/.local/bin:$PATH
uv python install -q 3.12; P=$(uv python find 3.12); $P --version; uv venv -q -p $P $HOME/pv; uv pip install -q -p $HOME/pv/bin/python poetry poetry-plugin-bundle poetry-plugin-export; export PATH=$HOME/pv/bin:$PATH; which poetry
export POETRY_VIRTUALENVS_IN_PROJECT=true; poetry env use $P; poetry install -q --with test,docs -E all > $O/inst.log 2>&1; tail -3 $O/inst.log
poetry run flake8 --extend-exclude=misp_modules/lib/,tests/,website/,.venv && echo FLAKE-OK
poetry run black --check misp_modules/modules/action_mod/arabybot.py tests/test_arabybot.py; poetry run isort --check misp_modules/modules/action_mod/arabybot.py tests/test_arabybot.py && echo ISORT-OK
poetry run black --diff -q misp_modules/modules/action_mod/arabybot.py tests/test_arabybot.py | head -60
make generate_docs > $O/gen.log 2>&1; echo "gen $?"; tail -3 $O/gen.log; git status --short | head -20; git diff > $O/docs.diff; wc -l $O/docs.diff
poetry run pytest -q tests/test_arabybot.py tests/test_expansion_metadata.py tests/test_module_documentation.py tests/test_cli_list_modules.py tests/test_module_config.py tests/test_pap.py 2>&1 | tail -15
for v in 3.11 3.13; do pip download -q x 2>/dev/null; docker run --rm -v $PWD:/m -w /m python:$v-slim sh -c "pip install -q pytest requests jinja2 pymisp 2>&1 | grep -v notice; python -m pytest -q -p no:cacheprovider tests/test_arabybot.py 2>&1 | tail -25"; done
mkdir -p /tmp/t; cd /tmp/t; openssl req -x509 -newkey rsa:2048 -nodes -days 2 -keyout k.pem -out c.pem -subj /CN=app.arabybot.com -addext subjectAltName=DNS:app.arabybot.com 2>/dev/null; chmod 644 k.pem; cd -
echo '127.0.0.2 app.arabybot.com' | sudo tee -a /etc/hosts; sudo nohup python3 ../fake.py 0 127.0.0.2 > /tmp/t/fake.log 2>&1 &
export ARABYBOT_SEND_KEY=abk_right REQUESTS_CA_BUNDLE=/tmp/t/c.pem; nohup poetry run misp-modules -l 127.0.0.1 > /tmp/t/mm.log 2>&1 &
sleep 40; curl -s http://127.0.0.1:6666/modules | python3 -c "import json,sys; print(json.dumps([m for m in json.load(sys.stdin) if m['name']=='arabybot'])[:900])"
q(){ curl -s http://127.0.0.1:6666/query -H 'Content-Type: application/json' -d "$1"; echo; }
q '{"module":"arabybot","data":{"Event":{"info":"حملة تصيد جديدة","uuid":"5b582d80-7a7e-4b6a-9f22-77656e72bb3b","date":"2026-12-27","id":"7"}},"params":{"recipients":"+12025550199, +12025550123","whatsapp_template":"misp_event","whatsapp_template_language":"ar"}}'
q '{"module":"arabybot","data":{"Event":{"info":"Phishing","uuid":"5b582d80-7a7e-4b6a-9f22-77656e72bb3b"}},"params":{"recipients":"+12025550199"}}'
q '{"module":"arabybot","data":{"Event":{"info":"Phishing","uuid":"5b582d80-7a7e-4b6a-9f22-77656e72bb3b"}},"params":{"recipients":"hello"}}'
cat /tmp/t/fake.log; grep -i 'arabybot\|error' /tmp/t/mm.log | head -5
