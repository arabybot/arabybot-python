set -x
export DEBIAN_FRONTEND=noninteractive
curl -fsSL -o /tmp/typora.deb https://downloads.typora.io/linux/typora_1.14.9_amd64.deb; sha256sum /tmp/typora.deb
sudo apt-get update -qq; sudo apt-get install -y -qq /tmp/typora.deb xvfb xdotool imagemagick dbus-x11 openbox > /tmp/apt.log 2>&1; tail -2 /tmp/apt.log
npm i --silent playwright-core > /dev/null 2>&1
mkdir -p ~/.config/Typora/themes; cp -r themes/. ~/.config/Typora/themes/; cp sample.md ~/sample.md
export DISPLAY=:7; Xvfb :7 -screen 0 1280x1800x24 & sleep 2; openbox & sleep 1
dbus-run-session -- typora --no-sandbox --remote-debugging-port=9333 ~/sample.md > /tmp/typora.log 2>&1 &
sleep 14; import -window root ../out/first.png; xdotool search --name '.*' getwindowname %@ 2>/dev/null | sort | uniq -c
curl -s -m 5 http://127.0.0.1:9333/json | head -40
node cdp.mjs ../out
import -window root ../out/last.png; tail -20 /tmp/typora.log; ls -la ~/.config/Typora ../out
