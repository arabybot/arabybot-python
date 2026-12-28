sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y qemu-system-x86 qemu-utils cloud-image-utils cloud-guest-utils gdisk parted socat 2>&1 | tail -1
sudo modprobe nbd max_part=16; sudo mkdir -p /mnt/w; sudo chown $USER /mnt/w; ssh-keygen -q -t ed25519 -N '' -f /mnt/w/k; export OUT=$(realpath ../out)
timeout 640 bash one.sh debian12 https://cloud.debian.org/images/cloud/bookworm/latest/debian-12-generic-amd64.qcow2 2201 nbd0 &
timeout 640 bash one.sh ubuntu2404 https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img 2204 nbd1 &
timeout 640 bash one.sh alma9 https://repo.almalinux.org/almalinux/9/cloud/x86_64/images/AlmaLinux-9-GenericCloud-latest.x86_64.qcow2 2207 nbd2 &
( set -x; sudo truncate -s 4G /mnt/m.img; sudo parted -s /mnt/m.img mklabel msdos mkpart primary ext4 1MiB 3GiB mkpart extended 3GiB 100% mkpart logical linux-swap 3073MiB 100%; sudo losetup -P /dev/loop21 /mnt/m.img; sudo mkfs.ext4 -q /dev/loop21p1; sudo mkdir -p /mnt/q; sudo mount /dev/loop21p1 /mnt/q; sudo truncate -s 8G /mnt/m.img; sudo losetup -c /dev/loop21; lsblk /dev/loop21
sudo growpart /dev/loop21 1; sudo parted /dev/loop21 rm 5; sudo growpart /dev/loop21 1; sudo parted /dev/loop21 rm 2; sudo growpart /dev/loop21 1; sudo resize2fs /dev/loop21p1; lsblk /dev/loop21; df -h /mnt/q ) > ../out/mbr.txt 2>&1
wait; for f in ../out/*.txt; do [ "$f" = ../out/sum.txt ] || { echo "=== $(basename $f .txt)"; cat $f; }; done
true
