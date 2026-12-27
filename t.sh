O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick poppler-utils libpulse0 xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1280x820x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
D=/tmp/g; mkdir -p $D /tmp/s
C=https://upload.wikimedia.org/wikipedia/commons; U='pronunciation-lookup/1.0'
curl -sL -A "$U" -o "$D/kataba.wav" "$C/d/d0/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/kattaba.wav" "$C/3/39/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D9%91%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/kaatib.wav" "$C/4/4f/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%A7%D8%AA%D9%90%D8%A8.wav"
sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1; mkdir -p /tmp/z
$P --FULL-TRUST --hide-picture > $O/gui.txt 2>&1 & sleep 8
S(){ $P --hide-picture --send "$@" > /dev/null 2>&1 & sleep 5; }
S $PWD/f1.praat; E=$(xdotool getactivewindow); import -window root $O/s/a1.png; xdotool key Return; sleep 1
E=$(xdotool search --name 'Sound kaatib' | tail -1); echo "id $E" > $O/sum.txt; import -window root $O/s/a2.png; grep -v -i 'alsa\|jack' $O/gui.txt | head -30 >> $O/sum.txt; cat $HOME/.config/praat/Preferences.txt | grep -i formant >> $O/sum.txt; true
