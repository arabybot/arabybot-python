sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y qemu-system-x86 qemu-utils cloud-image-utils cloud-guest-utils gdisk parted socat 2>&1 | tail -1
sudo modprobe nbd max_part=16; sudo mkdir -p /mnt/w; sudo chown $USER /mnt/w; ssh-keygen -q -t ed25519 -N '' -f /mnt/w/k; export OUT=$(realpath ../out)
timeout 640 bash one.sh debian12 https://cloud.debian.org/images/cloud/bookworm/latest/debian-12-generic-amd64.qcow2 2201 nbd0 &
timeout 640 bash one.sh ubuntu2404 https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img 2204 nbd1 &
timeout 640 bash one.sh alma9 https://repo.almalinux.org/almalinux/9/cloud/x86_64/images/AlmaLinux-9-GenericCloud-latest.x86_64.qcow2 2207 nbd2 &
wait; for f in ../out/*.txt; do [ "$f" = ../out/sum.txt ] || { echo "=== $(basename $f .txt)"; cat $f; }; done
true
