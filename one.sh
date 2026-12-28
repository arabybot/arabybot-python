#!/bin/bash
# one.sh <name> <url> <port> <nbd> : a swap partition right behind the system, then the commands of the guide
N=$1; U=$2; P=$3; B=/dev/$4; W=/mnt/w/$N; mkdir -p $W; cd $W; L=$OUT/$N.txt; : > $L
curl -sL --retry 3 -o base.img "$U" || { echo "download failed" >> $L; exit; }
qemu-img convert -O qcow2 base.img d.qcow2
V=$(qemu-img info --output=json d.qcow2 | python3 -c 'import json,sys;print(json.load(sys.stdin)["virtual-size"])')
qemu-img resize -q d.qcow2 $((V+1074790400))
sudo qemu-nbd -c $B d.qcow2; sleep 2; sudo sgdisk -e $B >/dev/null; NEW=$(sudo sgdisk -p $B | awk '$1 ~ /^[0-9]+$/ {print $1}' | sort -n | tail -1); for i in 2 3 4 5 6; do sudo sgdisk -i $i $B 2>/dev/null | grep -q 'does not exist' && { NEW=$i; break; }; done
sudo sgdisk -n $NEW:0:0 -t $NEW:8200 -c $NEW:swap $B >> $L 2>&1; sudo sgdisk -p $B >> $L; sudo partprobe $B; sleep 1; sudo mkswap ${B}p$NEW >> $L 2>&1; SU=$(sudo blkid -p -o value -s UUID ${B}p$NEW); sudo qemu-nbd -d $B >/dev/null; sleep 1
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
S="timeout 170 ssh -q -i /mnt/w/k -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=4 -p $P root@127.0.0.1"
wt(){ for i in $(seq 1 60); do $S -n true 2>/dev/null && break; sleep 2; done; }
up(){ sudo qemu-system-x86_64 -enable-kvm -cpu host -smp 2 -m 1800 -display none -daemonize -pidfile $W/pid -serial file:$W/serial.log -drive file=$W/d.qcow2,if=virtio -drive file=$W/seed.iso,if=virtio,format=raw,readonly=on -netdev user,id=n,hostfwd=tcp:127.0.0.1:$P-:22 -device virtio-net-pci,netdev=n; wt; $S -n 'cloud-init status --wait >/dev/null 2>&1; sync'; }
down(){ $S -n poweroff 2>/dev/null; for i in $(seq 1 40); do sudo kill -0 $(sudo cat $W/pid 2>/dev/null) 2>/dev/null || break; sleep 1; done; }
say(){ echo "--- $1" >> $L; }
show(){ $S -n 'df -hT / | tail -1; lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINT /dev/vda; swapon --show; systemd-analyze 2>/dev/null | head -1' >> $L 2>&1; }
again(){ $S -n reboot 2>/dev/null; sleep 12; wt; sleep 12; }
up; $S -n "echo 'UUID=$SU none swap sw 0 0' >> /etc/fstab; rpm -q cloud-utils-growpart 2>/dev/null; dpkg -S /usr/bin/growpart 2>/dev/null; [ -d /etc/initramfs-tools/conf.d ] && { echo 'RESUME=UUID=$SU' > /etc/initramfs-tools/conf.d/resume; update-initramfs -u; }; mkdir -p /srv/t; for i in 1 2 3; do head -c 40000000 /dev/urandom > /srv/t/\$i; done; cd /srv/t; sha256sum * > /root/sums; sync" >> $L 2>&1
again; say "installed like by hand: swap behind the system"; show
down; qemu-img resize -q d.qcow2 24G; up; say "disk 24G, after a start with cloud-init running"; show
RN=$($S -n 'R=$(findmnt -no SOURCE /); cat /sys/class/block/${R#/dev/}/partition'); echo "root is $RN, swap is $NEW" >> $L
say "the commands of the guide"
cat > g.sh <<Y
export LC_ALL=C; set -x
growpart /dev/vda $RN
swapoff /dev/vda$NEW
parted ---pretend-input-tty /dev/vda print <<< Fix
parted /dev/vda rm $NEW < /dev/null
sed -i.old '/\sswap\s/d' /etc/fstab
growpart /dev/vda $RN
case \$(findmnt -no FSTYPE /) in ext4) resize2fs /dev/vda$RN;; xfs) xfs_growfs / | tail -1;; esac
dd if=/dev/zero of=/swapfile bs=1M count=1024
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' | tee -a /etc/fstab
set +x; grep -v '^#' /etc/fstab; parted /dev/vda print; getenforce 2>/dev/null; ls -lZ /swapfile 2>/dev/null
Y
$S 'command -v parted >/dev/null || { apt-get update -q >/dev/null 2>&1; apt-get install -y parted 2>&1 | tail -1; echo "parted was missing"; }' < /dev/null >> $L 2>&1
$S 'bash -s' < g.sh >> $L 2>&1; show
again; say "after a restart"; show; $S -n 'cd /srv/t && sha256sum -c /root/sums; systemctl --failed --no-legend' >> $L 2>&1; sudo grep -aiE 'resume|gave up' serial.log | tail -4 >> $L
$S -n '[ -d /etc/initramfs-tools/conf.d ] && { echo RESUME=none > /etc/initramfs-tools/conf.d/resume; update-initramfs -u; }' >> $L 2>&1; : | sudo tee serial.log >/dev/null
again; say "after RESUME=none and another restart"; show; sudo grep -aiE 'resume|gave up' serial.log | tail -4 >> $L; say done; down
