O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick poppler-utils xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1280x820x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
D=/tmp/g; mkdir -p $D
C=https://upload.wikimedia.org/wikipedia/commons; U='pronunciation-lookup/1.0 (support@arabybot.com)'
curl -sL -A "$U" -o "$D/كتب.wav" "$C/d/d0/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/كتّب.wav" "$C/3/39/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%AA%D9%8E%D9%91%D8%A8%D9%8E.wav"; sleep 3
curl -sL -A "$U" -o "$D/كاتب.wav" "$C/4/4f/LL-Q13955_%28ara%29-Spotless_Mind1988-%D9%83%D9%8E%D8%A7%D8%AA%D9%90%D8%A8.wav"
( file $D/*.wav; k=1; for f in كتب كتّب كاتب; do $P --FULL-TRUST --run --utf8 look.praat "$D/$f.wav" $O/s/look$k.png; k=$((k+1)); done; $P --FULL-TRUST --run --utf8 axis.praat; echo "exit $?"
M=$HOME/.config/praat/models/whispercpp; mkdir -p $M "$HOME/.praat-dir/models/whispercpp"; ls -la $HOME/.config/praat $HOME/.local/share 2>/dev/null
for m in base small; do curl -sL -o $M/ggml-$m.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-$m.bin; done; ls -l $M
for m in ggml-base.bin ggml-small.bin; do for f in كتب كتّب كاتب; do $P --FULL-TRUST --run --utf8 asr.praat "$D/$f.wav" $m; done; done ) > $O/sum.txt 2>&1
cp $D/axis.png $D/axis.pdf $O/s/; pdftotext $D/axis.pdf - >> $O/sum.txt; pdftoppm -r 80 -png $D/axis.pdf $O/s/axispdf; true
