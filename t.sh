export DEBIAN_FRONTEND=noninteractive
echo "=== ubuntu"; sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -yq --no-install-recommends clamav clamav-daemon clamdscan >/dev/null 2>&1
sudo systemctl stop clamav-freshclam clamav-daemon clamav-daemon.socket; dpkg -l clamav-daemon | tail -1
python3 -B tests/test_program.py 2>&1 | tail -4
sudo python3 -B tests/e2e.py 2>&1 | cut -c1-900; sudo journalctl -t clamav-whatsapp --no-pager | tail -12
for image in debian:13-slim debian:12-slim; do echo "=== $image"
docker run --rm -v "$PWD:/w:ro" -w / $image sh -c 'apt-get update -q >/dev/null 2>&1; apt-get install -yq --no-install-recommends clamav clamav-daemon clamdscan python3 ca-certificates >/dev/null 2>&1; clamd --version; python3 --version; python3 -B /w/tests/e2e.py' 2>&1 | cut -c1-500 | tail -45; done
for image in rockylinux:9; do echo "=== $image"
docker run --rm -v "$PWD:/w:ro" -w / $image sh -c '(dnf -yq install epel-release; dnf -yq install clamav clamd clamav-update python3 util-linux) >/dev/null 2>&1; clamd --version; python3 --version; python3 -B /w/tests/e2e.py' 2>&1 | cut -c1-500 | tail -45; done
