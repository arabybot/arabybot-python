set -x
O=$PWD/../out; cd ea; git init -q . ; git add -A >/dev/null; git -c user.name=t -c user.email=t@t commit -qm t
docker compose -f tests/docker-compose.yml --project-name elastalert build tox > $O/build.log 2>&1; tail -3 $O/build.log
docker compose -f tests/docker-compose.yml --project-name elastalert run --rm tox tox -c tests/tox.ini > $O/tox.log 2>&1; echo "tox exit $?"; grep -nE 'passed|failed|error|arabybot|flake8|build succeeded|congratulations' $O/tox.log | cut -c1-220 | tail -40
# the page as the documentation build makes it
docker compose -f tests/docker-compose.yml --project-name elastalert run --rm tox sh -c 'cd docs && sphinx-build -q -b html -W source /home/elastalert/docs/build/html 2>&1 | tail -5; ls build/html | head' ; cp docs/build/html/alerts.html $O/ 2>/dev/null
