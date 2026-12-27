O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick poppler-utils libpulse0 xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1280x820x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
D=/tmp/g; mkdir -p $D /tmp/s
C=https://upload.wikimedia.org/wikipedia/commons; U='pronunciation-lookup/1.0'
curl -sL -A "$U" -o "$D/كتب.wav" "$C/d/d0/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/كتّب.wav" "$C/3/39/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D9%91%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/كاتب.wav" "$C/4/4f/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%A7%D8%AA%D9%90%D8%A8.wav"
( $P --FULL-TRUST --run --utf8 make.praat /tmp/s; $P --FULL-TRUST --run --utf8 grid.praat; echo "exit $?"; $P --FULL-TRUST --run --utf8 fig.praat; echo "exit $?"; $P --FULL-TRUST --run --utf8 durations.praat $D 2; echo "exit $?"; cat $D/measures.csv ) > $O/sum.txt 2>&1
cp $D/*.png $D/shadda.pdf $D/measures.csv $O/s/; k=1; for f in كتب كتّب كاتب; do cp $D/$f.TextGrid $O/s/tg$k.TextGrid; k=$((k+1)); done
pulseaudio --start --exit-idle-time=-1 > /dev/null 2>&1; pactl load-module module-null-sink > /dev/null 2>&1; sleep 1
$P --hide-picture > $O/gui.txt 2>&1 & sleep 8
S(){ $P --hide-picture --send "$@" > /dev/null 2>&1 & sleep 5; }
W=$(xdotool search --name '^Praat Objects$' | tail -1); S $PWD/gui.praat; xdotool windowmove $W 0 0; xdotool windowsize $W 620 640; sleep 2; import -window root $O/s/root1.png
xdotool mousemove 499 287 click 1; sleep 2; import -window root $O/s/menu.png; xdotool key Escape; sleep 1
S $PWD/gui2.praat; E=$(xdotool search --name 'TextGrid' | tail -1); xdotool windowmove $E 0 0; xdotool windowsize $E 1200 780; sleep 3; import -window $E $O/s/editor.png
xdotool windowminimize $E; sleep 1; S $PWD/gui3.praat; R=$(xdotool search --name 'SoundRecorder' | tail -1); import -window $R $O/s/recorder.png
S $PWD/gui4.praat; import -window root $O/s/trust.png; true
