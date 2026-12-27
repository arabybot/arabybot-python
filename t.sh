O=$PWD/../out; mkdir -p $O/s; H=$PWD
curl -sL -o p.dmg https://github.com/praat/praat.github.io/releases/download/v7.0.04/praat7004_mac.dmg; hdiutil attach -nobrowse -mountpoint /tmp/pm p.dmg | tail -1; ls /tmp/pm
P=/tmp/pm/Praat.app/Contents/MacOS/Praat; $P --version; mkdir -p /tmp/g
( $P --FULL-TRUST --run --utf8 $H/labels.praat /tmp/g & X=$!; sleep 60; kill $X 2>/dev/null ); ls -l /tmp/g; sw_vers; cp /tmp/g/* $O/s/; true
