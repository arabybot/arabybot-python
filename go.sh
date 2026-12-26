export TRIAL_OUT=$PWD/out; mkdir -p out report
php -v | head -1; php -d display_errors=1 app/tests/run.php
npm init -y > /dev/null; npm install --silent --no-audit --no-fund playwright-core axe-core
PHP_CLI_SERVER_WORKERS=4 php -d display_errors=1 -S 127.0.0.1:8080 -t app/public app/tests/server.php > server.log 2>&1 &
sleep 1; timeout 500 node look.mjs 2>&1 | tee report/sum.txt; grep -iE "warning|notice|fatal|deprecated|exception" server.log | sort | uniq -c | head -20 | tee -a report/sum.txt
cp server.log report/
