O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1280x820x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
D=/tmp/g; mkdir -p $D
( $P --FULL-TRUST --run --utf8 make.praat $D; echo "exit $?"; $P --FULL-TRUST --run --utf8 grid.praat; echo "exit $?"
echo "== durations tier 3"; $P --FULL-TRUST --run --utf8 durations.praat $D 3; echo "exit $?"; cat $D/measures.csv | grep 'كاتب'
echo "== no trust"; mkdir -p /tmp/k; cp $D/كاتب.* /tmp/k/; timeout 20 $P --run --utf8 durations.praat /tmp/k 3 ; echo "exit $?" ; ls -l /tmp/k; pdffonts $D/figure.pdf ) > $O/sum.txt 2>&1
cp $D/figure.png $O/s/; cp $D/figure.pdf $D/pitch.png $O/s/; cp $D/كاتب.TextGrid $O/s/kaatib.TextGrid
$P --FULL-TRUST --hide-picture > $O/gui.txt 2>&1 & sleep 9
W=$(xdotool search --name '^Praat Objects$' | tail -1); $P --FULL-TRUST --hide-picture --send $PWD/gui.praat; sleep 4; xdotool windowmove $W 0 0 windowsize $W 620 640; sleep 1; import -window $W $O/s/objects.png; xdotool getwindowgeometry $W >> $O/sum.txt
xdotool mousemove 520 60; sleep 1; import -window root $O/s/root1.png
$P --FULL-TRUST --hide-picture --send $PWD/gui2.praat; sleep 6; E=$(xdotool search --name 'TextGrid' | tail -1); xdotool windowmove $E 0 0 windowsize $E 1180 760; sleep 3; import -window $E $O/s/editor.png; import -window root $O/s/root2.png
xdotool search --name '.' getwindowname %@ > $O/win.txt 2>&1
$P --FULL-TRUST --hide-picture --send $PWD/gui3.praat; sleep 5; import -window root $O/s/root3.png
cat $O/gui.txt $O/win.txt >> $O/sum.txt; true
