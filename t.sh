O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1500x1000x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
mkdir -p /tmp/g; D=/tmp/g
( echo "== make"; $P --FULL-TRUST --run --utf8 make.praat $D; echo "exit $?"; echo "== fig"; $P --FULL-TRUST --run --utf8 fig.praat $D; echo "exit $?"
mkdir -p /tmp/h; cp $D/*.wav /tmp/h/; cp $D/كاتب.TextGrid /tmp/h/; for f in كتب درس درّس سيف صيف سؤال خبر; do cp "$D/raw-$f.TextGrid" "/tmp/h/$f.TextGrid"; done; ls -l /tmp/h
echo "== durations tier 2"; $P --FULL-TRUST --run --utf8 durations.praat /tmp/h 2; echo "exit $?"; cat /tmp/h/measures.csv; head -c 60 /tmp/h/measures.csv | xxd | head -3; cp /tmp/h/measures.csv $O/s/measures.csv
echo "== tiers in raw"; grep -n 'name = ' "$D/raw-كاتب.TextGrid"; file "$D/كاتب.TextGrid"
echo "== without the trust option"; timeout 20 $P --run --utf8 durations.praat /tmp/h 4; echo "exit $?" ) > $O/sum.txt 2>&1
cp $D/figure*.png $O/s/; cp $D/كاتب.TextGrid $O/s/katab.TextGrid
$P --FULL-TRUST --send $PWD/open.praat > $O/gui.txt 2>&1 & sleep 14; import -window root $O/s/gui1.png
xdotool search --name '.' getwindowname %@ > $O/win.txt 2>&1; cat $O/gui.txt $O/win.txt >> $O/sum.txt; true
