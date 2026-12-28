#!/bin/bash
# one.sh <name> <url> <port>
N=$1; U=$2; P=$3; W=/mnt/w/$N; mkdir -p $W; cd $W; L=$OUT/$N.txt; : > $L
curl -sL --retry 3 -o base.img "$U" || { echo "download failed" >> $L; exit; }
qemu-img create -q -f qcow2 -F qcow2 -b base.img d.qcow2 12G
cat > user-data <<Y
#cloud-config
disable_root: false
users:
  - name: root
    ssh_authorized_keys:
      - $(cat /mnt/w/k.pub)
Y
printf 'instance-id: t1\nlocal-hostname: srv\n' > meta-data
cloud-localds seed.iso user-data meta-data
S="ssh -q -i /mnt/w/k -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=4 -p $P root@127.0.0.1"
up(){ sudo qemu-system-x86_64 -enable-kvm -cpu host -smp 2 -m 1800 -display none -daemonize -pidfile $W/pid -serial file:$W/serial.log -drive file=$W/d.qcow2,if=virtio,id=dd -drive file=$W/seed.iso,if=virtio,format=raw,readonly=on -netdev user,id=n,hostfwd=tcp:127.0.0.1:$P-:22 -device virtio-net-pci,netdev=n -qmp unix:$W/q.sock,server,nowait
  for i in $(seq 1 75); do $S true 2>/dev/null && break; sleep 2; done; $S 'cloud-init status --wait >/dev/null 2>&1; sync'; }
down(){ $S 'poweroff' 2>/dev/null; for i in $(seq 1 40); do sudo kill -0 $(sudo cat $W/pid 2>/dev/null) 2>/dev/null || break; sleep 1; done; }
say(){ echo "--- $1" >> $L; }
show(){ $S 'df -hT / | tail -1; lsblk -no NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT /dev/vda' >> $L 2>&1; }
up; say "OS"; $S '. /etc/os-release; echo $PRETTY_NAME; uname -r; cloud-init --version 2>&1; command -v growpart parted sgdisk; ls /sys/firmware/efi >/dev/null 2>&1 && echo UEFI || echo BIOS; swapon --show; blkid -o value -s PTTYPE /dev/vda; systemctl is-enabled cloud-init 2>&1 | head -1' >> $L 2>&1
say "1. first start, disk 12G"; show
$S 'mkdir -p /srv/t; for i in 1 2 3 4 5; do head -c 40000000 /dev/urandom > /srv/t/$i; done; cd /srv/t; sha256sum * > /root/sums; sync'
down; qemu-img resize -q d.qcow2 24G; up; say "2. disk 24G, after shutdown and start"; show; $S 'journalctl -b -u cloud-init -u cloud-init-local -u cloud-init-main -u cloud-init-network --no-pager 2>/dev/null | grep -iE "growpart|resiz" | tail -4; grep -iE "growpart.*(chang|resiz)|resizefs|Resized" /var/log/cloud-init.log | tail -4 | cut -c1-220' >> $L 2>&1
say "3. disk 36G while running, nothing typed yet"; printf '{"execute":"qmp_capabilities"}\n{"execute":"block_resize","arguments":{"device":"dd","size":38654705664}}\n' | sudo timeout 5 socat - UNIX-CONNECT:$W/q.sock > qmp.out 2>&1; tail -1 qmp.out >> $L; sleep 3; show
say "4. plain restart of the running system"; $S 'dmesg | grep -i "capacity change" | tail -2' >> $L 2>&1; $S reboot 2>/dev/null; sleep 12; for i in $(seq 1 60); do $S true 2>/dev/null && break; sleep 2; done; $S 'cloud-init status --wait >/dev/null 2>&1'; show
say "5. cloud-init switched off, disk 48G, start"; $S 'touch /etc/cloud/cloud-init.disabled; sync'; down; qemu-img resize -q d.qcow2 48G; up; show
say "6. commands"; $S 'export LC_ALL=C; R=$(findmnt -no SOURCE /); T=$(findmnt -no FSTYPE /); R=${R%%\[*}; echo "root on $R ($T)"; if ! command -v growpart >/dev/null; then echo "no growpart"; fi
case $R in /dev/mapper/*) PV=$(pvs --noheadings -o pv_name | tr -d " " | head -1);; *) PV=$R;; esac
D=/dev/$(lsblk -no PKNAME $PV | head -1); NUM=$(cat /sys/class/block/${PV#/dev/}/partition); echo "\$ growpart $D $NUM"; growpart $D $NUM; echo "exit $?"
case $R in /dev/mapper/*) echo "\$ pvresize $PV"; pvresize $PV; echo "\$ lvextend -l +100%FREE $R"; lvextend -l +100%FREE $R;; esac
case $T in ext4) echo "\$ resize2fs $R"; resize2fs $R;; xfs) echo "\$ xfs_growfs /"; xfs_growfs / | tail -2;; btrfs) echo "\$ btrfs filesystem resize max /"; btrfs filesystem resize max /;; esac' >> $L 2>&1; show
say "7. files"; $S 'cd /srv/t && sha256sum -c /root/sums | sort | uniq -c | tail -5; echo "$ growpart again"; P=$(findmnt -no SOURCE / ); P=${P%%\[*}; case $P in /dev/mapper/*) ;; *) growpart /dev/$(lsblk -no PKNAME $P) $(cat /sys/class/block/${P#/dev/}/partition);; esac' >> $L 2>&1
down; say done
