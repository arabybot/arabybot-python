#!/bin/bash
# one.sh <name> <url> <port>
N=$1; U=$2; P=$3; Z=$4; W=/mnt/w/$N; mkdir -p $W; cd $W; L=$OUT/$N.txt; : > $L
curl -sL --retry 3 -o base.img "$U" || { echo "download failed" >> $L; exit; }
qemu-img create -q -f qcow2 -F qcow2 -b base.img d.qcow2 $Z
cat > user-data <<Y
#cloud-config
disable_root: false
growpart:
  mode: off
resize_rootfs: false
users:
  - name: root
    ssh_authorized_keys:
      - $(cat /mnt/w/k.pub)
Y
printf 'instance-id: t1\nlocal-hostname: srv\n' > meta-data
cloud-localds seed.iso user-data meta-data
S="timeout 150 ssh -n -q -i /mnt/w/k -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=4 -p $P root@127.0.0.1"
up(){ sudo qemu-system-x86_64 -enable-kvm -cpu host -smp 2 -m 1800 -display none -daemonize -pidfile $W/pid -serial file:$W/serial.log -drive file=$W/d.qcow2,if=virtio,id=dd -drive file=$W/seed.iso,if=virtio,format=raw,readonly=on -netdev user,id=n,hostfwd=tcp:127.0.0.1:$P-:22 -device virtio-net-pci,netdev=n -qmp unix:$W/q.sock,server,nowait
  for i in $(seq 1 50); do $S true 2>/dev/null && break; sleep 2; done; $S 'cloud-init status --wait >/dev/null 2>&1; sync'; }
down(){ $S 'poweroff' 2>/dev/null; for i in $(seq 1 40); do sudo kill -0 $(sudo cat $W/pid 2>/dev/null) 2>/dev/null || break; sleep 1; done; }
say(){ echo "--- $1" >> $L; }
show(){ $S 'df -hT / | tail -1; lsblk -no NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT /dev/vda' >> $L 2>&1; }
up; say "small start"; show
$S 'touch /etc/cloud/cloud-init.disabled; export LC_ALL=C; D=/dev/vda; R=$(findmnt -no SOURCE /); echo ",1G,S" | sfdisk --append --no-reread --force $D 2>&1 | tail -3; partx -u $D; sleep 1; lsblk -no NAME,START,SIZE $D; P=$(lsblk -rno NAME,PARTTYPENAME $D | grep -i swap | cut -d" " -f1); mkswap -q /dev/$P; echo "UUID=$(blkid -o value -s UUID /dev/$P) none swap sw 0 0" >> /etc/fstab; systemctl daemon-reload; swapon -a; swapon --show; cat /etc/fstab; mkdir -p /srv/t; for i in 1 2 3; do head -c 40000000 /dev/urandom > /srv/t/$i; done; cd /srv/t; sha256sum * > /root/sums; sync' >> $L 2>&1
down; qemu-img resize -q d.qcow2 24G; up; say "disk 24G, swap behind the system"; show
say "commands"; $S 'export LC_ALL=C; R=$(findmnt -no SOURCE /); N=$(cat /sys/class/block/${R#/dev/}/partition); SW=$(swapon --show=NAME --noheadings | head -1); M=$(cat /sys/class/block/${SW#/dev/}/partition); set -x; growpart /dev/vda $N; swapoff $SW; cp /etc/fstab /etc/fstab.old; sed -i "/ swap /d" /etc/fstab; sfdisk --delete --no-reread --force /dev/vda $M; partx -d --nr $M /dev/vda; growpart /dev/vda $N; T=$(findmnt -no FSTYPE /); [ $T = ext4 ] && resize2fs $R; [ $T = xfs ] && xfs_growfs /; dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile; echo "/swapfile none swap sw 0 0" >> /etc/fstab; set +x; swapon --show; cat /etc/fstab' >> $L 2>&1; show
say "after a restart"; T0=$(date +%s); $S reboot 2>/dev/null; sleep 10; for i in $(seq 1 90); do $S true 2>/dev/null && break; sleep 1; done; echo "back after $(( $(date +%s)-T0 )) s" >> $L; sleep 15; $S 'swapon --show; systemctl is-system-running; systemctl --failed --no-legend; systemd-analyze | head -1; cd /srv/t && sha256sum -c /root/sums' >> $L 2>&1; show; down
