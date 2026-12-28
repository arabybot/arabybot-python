sudo apt-get -qq update > /dev/null 2>&1; sudo apt-get -qq install -y nut-client nut-server shellcheck > /dev/null 2>&1; php -v | head -1
cd plug; shellcheck computer/nut-power-log && echo "shellcheck: nothing"
sudo timeout 300 python3 tests/e2e.py 2>&1 | tail -n 120
exit 0
