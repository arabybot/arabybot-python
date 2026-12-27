O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; for p in xvfb fonts-noto-core imagemagick poppler-utils xdotool libgtk-3-0t64 libpango-1.0-0 pulseaudio libasound2t64 openbox; do sudo apt-get install -y -qq $p > /dev/null 2>&1; done
curl -sL -o q.tgz https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_linux-x64v3.tar.gz; mkdir pg; tar --warning=no-unknown-keyword -xzf q.tgz -C pg; P=$PWD/pg/praat; chmod +x $P
export DISPLAY=:7; Xvfb :7 -screen 0 1280x820x24 > /dev/null 2>&1 & sleep 2; export DISPLAY=:7; openbox > /dev/null 2>&1 & sleep 1; export DISPLAY=:7
D=/tmp/g; mkdir -p $D
( $P --FULL-TRUST --run --utf8 labels.praat $D; echo "exit $?" ) > $O/sum.txt 2>&1; cp $D/labels.* $D/grid.png $O/s/
curl -sL -o $D/k.mp3 https://archive.org/download/kalilawadimna_2608_librivox/kalilawadimna_06_ibnalmuqaffa_64kb.mp3; sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
ffmpeg -v error -y -ss 0 -t 90 -i $D/k.mp3 -ac 1 -ar 44100 $D/kalila.wav; ls -l $D >> $O/sum.txt; cp $D/kalila.wav /tmp/kalila.wav
M=$HOME/.config/praat/models/whispercpp; mkdir -p $M; for m in base small large-v3-turbo-q5_0; do curl -sL -o $M/ggml-$m.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-$m.bin; done; ls -l $M >> $O/sum.txt
cat > asr2.praat <<'X'
form: "x"
  sentence: "Model", ""
endform
s = Read from file: "/tmp/g/kalila.wav"
stopwatch
r = Create SpeechRecognizer: model$, "Arabic"
selectObject: r, s
t$ = Transcribe
appendInfoLine: model$, " | ", t$, " | ", fixed$ (stopwatch, 1), " s"
X
for m in base small large-v3-turbo-q5_0; do timeout 900 $P --FULL-TRUST --run --utf8 asr2.praat ggml-$m.bin 2>/dev/null | grep '^ggml' >> $O/sum.txt; done; nproc >> $O/sum.txt; ffmpeg -v error -y -i $D/kalila.wav -b:a 48k $O/s/kalila.mp3; true
