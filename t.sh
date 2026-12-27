O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o p.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3-barren.tar.gz; mkdir pb; tar --warning=no-unknown-keyword -xzf p.tgz -C pb; ls -l pb > $O/sum.txt
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; ls -l pg >> $O/sum.txt
B=pb/praat_barren; G=pg/praat; chmod +x $B $G; $B --version >> $O/sum.txt 2>&1
$B --FULL-TRUST --run --utf8 a.praat $O/s > $O/a.txt 2>&1; echo "exit $?" >> $O/a.txt
cat $O/a.txt >> $O/sum.txt
mkdir -p /tmp/g; cp $O/s/kaataba.wav $O/s/arabic.TextGrid /tmp/g/; cp gui.praat /tmp/g/
export DISPLAY=:7; Xvfb :7 -screen 0 1500x1000x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1
export DISPLAY=:7; $PWD/pg/praat --FULL-TRUST --hide-picture --send /tmp/g/gui.praat > $O/gui.txt 2>&1 & sleep 12
export DISPLAY=:7; import -window root $O/s/gui1.png; xdotool search --name '.' getwindowname %@ > $O/win.txt 2>&1; sleep 3; import -window root $O/s/gui2.png
cat $O/a.txt $O/gui.txt $O/win.txt >> $O/sum.txt; ls $O/s >> $O/sum.txt; true
