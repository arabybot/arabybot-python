sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y qemu-system-x86 qemu-utils cloud-image-utils socat 2>&1 | tail -1
ls -la /dev/kvm; df -h /mnt | tail -1; sudo mkdir -p /mnt/w; sudo chown $USER /mnt/w; ssh-keygen -q -t ed25519 -N '' -f /mnt/w/k; export OUT=$(realpath ../out)
go(){ bash one.sh "$@"; }
(go debian13 https://cloud.debian.org/images/cloud/trixie/latest/debian-13-generic-amd64.qcow2 2201; go debian12 https://cloud.debian.org/images/cloud/bookworm/latest/debian-12-generic-amd64.qcow2 2202; go ubuntu2204 https://cloud-images.ubuntu.com/jammy/current/jammy-server-cloudimg-amd64.img 2203) &
(go ubuntu2404 https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img 2204; go ubuntu2604 https://cloud-images.ubuntu.com/resolute/current/resolute-server-cloudimg-amd64.img 2205; go arch https://geo.mirror.pkgbuild.com/images/latest/Arch-Linux-x86_64-cloudimg.qcow2 2206) &
(go alma9 https://repo.almalinux.org/almalinux/9/cloud/x86_64/images/AlmaLinux-9-GenericCloud-latest.x86_64.qcow2 2207; go alma10 https://repo.almalinux.org/almalinux/10/cloud/x86_64/images/AlmaLinux-10-GenericCloud-latest.x86_64.qcow2 2208) &
(go rocky9 https://dl.rockylinux.org/pub/rocky/9/images/x86_64/Rocky-9-GenericCloud-Base.latest.x86_64.qcow2 2209; go rocky9lvm https://dl.rockylinux.org/pub/rocky/9/images/x86_64/Rocky-9-GenericCloud-LVM.latest.x86_64.qcow2 2210) &
wait; for f in ../out/*.txt; do [ "$f" = ../out/sum.txt ] || { echo "=== $(basename $f .txt)"; cat $f; }; done
true
