O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq xvfb openbox vim-gtk3 xfce4-terminal konsole mlterm xterm imagemagick fonts-dejavu fonts-noto-core fonts-kacst > /dev/null 2>&1
bash shot.sh > $O/sum.txt 2>&1; dpkg -l | grep -E 'libvte|konsole |mlterm |vim-gtk3 ' | awk '{print $2,$3}' >> $O/sum.txt; true
