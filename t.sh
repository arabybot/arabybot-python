sudo apt-get -qq update > /dev/null 2>&1; sudo apt-get -qq install -y nut-client nut-server > /dev/null 2>&1; dpkg -l | grep -E "nut-(client|server)" | cut -c1-80
grep -rn "NOTIFYTYPE\|NOTIFYCMD" /usr/share/doc/nut-client /etc/nut/upsmon.conf | head -8 | cut -c1-200; id nut; ls -ld /var/lib/nut /run/nut
cd plug; python3 tests/test_program.py 2>&1 | tail -n 5
sudo timeout 300 python3 tests/e2e.py 2>&1 | tail -n 120
sudo journalctl -t nut-whatsapp --no-pager | tail -n 20 | cut -c1-220; sudo journalctl -t upsmon --no-pager | tail -n 25 | cut -c1-200
exit 0
