O=$PWD/../out; mkdir -p $O/s; curl -sL -o p.zip https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_win-x64v3.zip; unzip -oq p.zip -d pw; ls pw
P=$(ls pw/*.exe | head -1); mkdir -p g; W=$(cygpath -w $PWD/g); timeout 90 $P --FULL-TRUST --run --utf8 "$(cygpath -w $PWD/labels.praat)" "$W"; echo "exit $?"; ls -l g; cp g/* $O/s/; true
