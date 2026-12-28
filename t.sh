# Real clamd on Ubuntu, with its AppArmor profile, on a machine of GitHub
set -x
export DEBIAN_FRONTEND=noninteractive
sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -yq --no-install-recommends clamav clamav-daemon >/dev/null 2>&1
dpkg -l clamav-daemon | tail -1; lsb_release -d
sudo systemctl stop clamav-daemon clamav-freshclam clamav-daemon.socket
cat /etc/apparmor.d/usr.sbin.clamd; ls /etc/apparmor.d/local; sudo aa-status | grep -n -A3 clam
systemctl cat clamav-daemon | head -40
grep -vE "^#|^$" /etc/clamav/clamd.conf
