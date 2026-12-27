export DEBIAN_FRONTEND=noninteractive
curl -fsSL -o /tmp/typora.deb https://downloads.typora.io/linux/typora_1.14.9_amd64.deb
sudo apt-get update -qq; sudo apt-get install -y -qq /tmp/typora.deb xvfb xdotool imagemagick dbus-x11 openbox fonts-noto-core poppler-utils > /tmp/apt.log 2>&1; tail -1 /tmp/apt.log
mkdir -p ~/.config/Typora/themes; cp -r themes/. ~/.config/Typora/themes/; cp sample.md ~/sample.md
export DISPLAY=:7; Xvfb :7 -screen 0 1100x1500x24 & sleep 2; openbox 2>/dev/null & sleep 1
dbus-run-session -- typora --no-sandbox ~/sample.md > /tmp/typora.log 2>&1 &
shot(){ import -window root ../out/$1.png; }
wins(){ for w in $(xdotool search --onlyvisible --name '.+' 2>/dev/null); do echo "$w $(xdotool getwindowname $w) $(xdotool getwindowgeometry --shell $w | tr '\n' ' ')"; done; }
sleep 15; shot 1; wins
bash steps.sh
tail -5 /tmp/typora.log; grep -oE '"[a-zA-Z]*heme[a-zA-Z]*"[^,]*' ~/.config/Typora/profile.data 2>/dev/null; ls ~/.config/Typora
