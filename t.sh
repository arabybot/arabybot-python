sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y gparted xvfb xdotool openbox imagemagick x11-utils cloud-guest-utils gdisk language-pack-ar language-pack-gnome-ar fonts-noto-core adwaita-icon-theme 2>&1 | tail -1
gparted --version 2>/dev/null; dpkg -s gparted | grep Version; ls /usr/share/locale*/ar/LC_MESSAGES/gparted.mo
export OUT=$(realpath ../out)
mk(){ sudo umount /mnt/r 2>/dev/null; sudo swapoff /dev/loop20p2 2>/dev/null; sudo losetup -d /dev/loop20 2>/dev/null; sudo truncate -s 0 /mnt/d.img; sudo truncate -s 8G /mnt/d.img
 sudo parted -s /mnt/d.img mklabel gpt mkpart root ext4 1MiB 7GiB mkpart swap linux-swap 7GiB 100% ; sudo losetup -P /dev/loop20 /mnt/d.img; sudo mkfs.ext4 -q -L system /dev/loop20p1; sudo mkswap -q -L swap /dev/loop20p2 >/dev/null
 sudo mkdir -p /mnt/r; sudo mount /dev/loop20p1 /mnt/r; sudo bash -c 'mkdir -p /mnt/r/t; for i in $(seq 1 20); do head -c 100000000 /dev/urandom > /mnt/r/t/$i; done; cd /mnt/r/t; sha256sum * > /root/sums; sync'
 sudo truncate -s 16G /mnt/d.img; sudo losetup -c /dev/loop20; }
mk; echo "--- after enlarging"; lsblk -o NAME,SIZE,FSTYPE,MOUNTPOINT /dev/loop20; df -h /mnt/r | tail -1; date +%T; echo '$ growpart with swap behind'; sudo env LC_ALL=C growpart /dev/loop20 1; echo "exit $?"
echo '$ parted print'; echo "" | sudo parted /dev/loop20 print 2>&1 | head -20
sudo swapon /dev/loop20p2
Xvfb :7 -screen 0 1000x640x24 >/dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox >/dev/null 2>&1 & sleep 1; xhost + >/dev/null 2>&1
s(){ import -window root $OUT/$1.png; }
run(){ sudo env DISPLAY=:7 LANG=$1 LC_ALL=$1 GDK_BACKEND=x11 NO_AT_BRIDGE=1 gparted /dev/loop20 > $OUT/gp-$2.log 2>&1 & sleep 12; }
run C.UTF-8 en; xdotool key Return; sleep 6
W=$(xdotool search --name ' - GParted$' | tail -1); xdotool windowsize $W 980 560; xdotool windowmove $W 5 25; sleep 1; s 01-start
c(){ xdotool mousemove $1 $2; sleep .3; xdotool click 1; sleep ${3:-1}; }
c 60 260; xdotool key alt+p; sleep 1; s 02-menu; c 260 281 5; s 03-swapoff
c 60 260; c 130 95 2; s 04-dlg; xdotool search --onlyvisible --name 'Resize' getwindowname %@ getwindowgeometry %@
for i in 1 2 3 4 5; do xdotool key Tab; sleep .4; s 05-tab$i; done
D=$(xdotool search --onlyvisible --name 'Resize' | tail -1); eval $(xdotool getwindowgeometry --shell $D); echo "dialog $X $Y $WIDTH $HEIGHT"
xdotool key Escape; sleep 1; c 60 260; c 130 95 2; xdotool key Tab; xdotool key ctrl+a; xdotool type 8192; xdotool key Tab; sleep 1; s 06-typed
true
