sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y gparted xvfb xdotool openbox imagemagick x11-utils cloud-guest-utils gdisk language-pack-ar language-pack-gnome-ar fonts-noto-core adwaita-icon-theme 2>&1 | tail -1
gparted --version 2>/dev/null; dpkg -s gparted | grep Version; ls /usr/share/locale*/ar/LC_MESSAGES/gparted.mo
export OUT=$(realpath ../out)
Xvfb :7 -screen 0 1000x640x24 >/dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox >/dev/null 2>&1 & sleep 1; xhost + >/dev/null 2>&1
timeout -k 5 330 bash do.sh en C.UTF-8 130 2>&1; sudo pkill -9 gparted; timeout -k 5 330 bash do.sh ar ar_EG.UTF-8 860 2>&1
sudo chown $USER $OUT/*
true
