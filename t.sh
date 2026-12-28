export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -yq --no-install-recommends clamav clamav-daemon clamdscan >/dev/null 2>&1
for v in 8.5 7.4; do bash tests/e2e.sh $v; done
exit 0
