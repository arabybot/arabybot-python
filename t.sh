sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y gparted xvfb xdotool openbox imagemagick x11-utils cloud-guest-utils gdisk language-pack-ar language-pack-gnome-ar fonts-noto-core adwaita-icon-theme 2>&1 | tail -1
gparted --version 2>/dev/null; dpkg -s gparted | grep Version; ls /usr/share/locale*/ar/LC_MESSAGES/gparted.mo
export OUT=$(realpath ../out)
mk(){ sudo umount /mnt/r 2>/dev/null; sudo swapoff /dev/loop20p2 2>/dev/null; sudo losetup -d /dev/loop20 2>/dev/null; sudo truncate -s 0 /mnt/d.img; sudo truncate -s 8G /mnt/d.img
 sudo parted -s /mnt/d.img mklabel gpt mkpart root ext4 1MiB 7GiB mkpart swap linux-swap 7GiB 100% ; sudo losetup -P /dev/loop20 /mnt/d.img; sudo mkfs.ext4 -q -L system /dev/loop20p1; sudo mkswap -q -L swap /dev/loop20p2 >/dev/null
 sudo mkdir -p /mnt/r; sudo mount /dev/loop20p1 /mnt/r; sudo bash -c 'mkdir -p /mnt/r/t; for i in $(seq 1 20); do head -c 100000000 /dev/urandom > /mnt/r/t/$i; done; cd /mnt/r/t; sha256sum * > /root/sums; sync'
 sudo truncate -s 16G /mnt/d.img; sudo losetup -c /dev/loop20; }
Xvfb :7 -screen 0 1000x640x24 >/dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox >/dev/null 2>&1 & sleep 1; xhost + >/dev/null 2>&1
s(){ import -window root $OUT/$1.png; }
run(){ sudo env DISPLAY=:7 LANG=$1 LC_ALL=$1 GDK_BACKEND=x11 NO_AT_BRIDGE=1 gparted /dev/loop20 > $OUT/gp-$2.log 2>&1 & sleep 12; }
c(){ xdotool mousemove $1 $2; sleep .3; xdotool click 1; sleep ${3:-1}; }
tabs(){ for q in $(seq 1 $1); do xdotool key Tab; sleep .2; done; }
info(){ lsblk -bno NAME,START,SIZE /dev/loop20; lsblk -no NAME,SIZE,FSTYPE,UUID,MOUNTPOINT /dev/loop20; df -h /mnt/r | tail -1; swapon --show=NAME,SIZE --noheadings; }
do1(){ mk; sudo swapon /dev/loop20p2; echo "=== $1 before"; info; run $2 $1; s $1-01-fix; xdotool key Return; sleep 6
 W=$(xdotool search --name '/dev/loop20' | tail -1); xdotool windowsize $W 980 560; xdotool windowmove $W 5 25; sleep 1; s $1-02-start
 c 500 260; xdotool key alt+p; sleep 1; [ $1 = ar ] && { xdotool key Escape; sleep .5; c $((990-229)) 55; }; s $1-03-menu; [ $1 = ar ] && xdotool key Down; sleep .3; s $1-03b-menu; xdotool key Return; sleep 5; s $1-04-swapoff
 swapon --show | grep loop20 && echo "swap still on"
 c 500 260; c $3 95 2; xdotool type 8193; tabs 1; sleep .5; s $1-05-moveswap; tabs 4; xdotool key Return; sleep 2; s $1-06-notice; xdotool key Return; sleep 2; s $1-06b-after
 c 500 234; c $3 95 2; s $1-07-growdlg; tabs 1; xdotool key ctrl+a; xdotool type 15359; tabs 1; sleep .5; s $1-08-grow; tabs 3; xdotool key Return; sleep 2; s $1-09-pending
 xdotool key ctrl+Return; sleep 2; s $1-10-confirm; tabs 1; sleep .3; s $1-10b-confirm; T0=$(date +%s.%N); xdotool key Return; for q in $(seq 1 60); do sleep 1; A=$(df --output=size -BG /mnt/r | tail -1 | tr -d ' G'); [ "$A" -gt 12 ] && break; done; echo "grown after $(echo "$(date +%s.%N)-$T0" | bc) s"; sleep 6; s $1-11-done; D=$(xdotool getactivewindow); eval $(xdotool getwindowgeometry --shell $D); echo "done dialog $X $Y $WIDTH $HEIGHT"; if [ $1 = ar ]; then c $((X+WIDTH-25)) $((Y+97)) 2; else c $((X+25)) $((Y+97)) 2; fi; s $1-11b-details; tabs 1; s $1-11c; if [ $1 = ar ]; then c $((X+190)) $((Y+HEIGHT-22)) 2; else c $((X+WIDTH-190)) $((Y+HEIGHT-22)) 2; fi; s $1-11d-save; xdotool key Return; sleep 2; s $1-11e; xdotool key Escape; sleep 2; s $1-12-end
 echo "=== $1 after"; info; ( cd /mnt/r/t; sudo sha256sum -c /root/sums | awk '{print $NF}' | sort | uniq -c ); sudo swapon /dev/loop20p2 && swapon --show; sudo pkill gpartedbin; sleep 2; sudo pkill gparted; sleep 1; sudo swapoff /dev/loop20p2; sudo umount /mnt/r; sudo e2fsck -fn /dev/loop20p1 2>&1 | tail -3; }
do1 en C.UTF-8 130; do1 ar ar_EG.UTF-8 860
sudo find /root /home $PWD / -maxdepth 2 -name 'gparted_details*' 2>/dev/null | while read f; do sudo cp "$f" $OUT/; done; sudo chown $USER $OUT/*; ls $OUT | grep details
docker run --rm almalinux:9 sh -c 'dnf -q provides growpart 2>/dev/null | head -3' ; docker run --rm debian:13 sh -c 'apt-get update -q >/dev/null 2>&1; apt-cache show cloud-guest-utils | grep -E "^(Package|Version)"; command -v growpart || echo no growpart in a plain debian:13'
true
