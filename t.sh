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
( file $D/*.wav; $P --FULL-TRUST --run --utf8 grid.praat; echo "exit $?"; cp $D/*.wav $D/*.TextGrid measure.praat figure.praat README.txt /tmp/z/
$P --FULL-TRUST --run --utf8 measure.praat /tmp/z 2 5000; echo "exit $?"; cat /tmp/z/measures.csv; $P --FULL-TRUST --run --utf8 synth2.praat; echo "exit $?"; $P --FULL-TRUST --run --utf8 figrun.praat; echo "exit $?"
mkdir -p /tmp/w; cp /tmp/z/kataba.* /tmp/w/; mv /tmp/w/kataba.wav "/tmp/w/كلمة أولى.wav"; mv /tmp/w/kataba.TextGrid "/tmp/w/كلمة أولى.TextGrid"; $P --FULL-TRUST --run --utf8 measure.praat /tmp/w 2 5000; head -3 /tmp/w/measures.csv
soffice --version; which soffice ) > $O/sum.txt 2>&1
for f in kataba kattaba kaatib; do ffmpeg -v error -y -i $D/$f.wav -b:a 96k $O/s/$f.mp3; done; mkdir -p $O/z; cp /tmp/z/* $O/z/; cp $D/figrun.png $O/s/; true
