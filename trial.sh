# runs inside the container of one Octave version
mkdir -p /tmp/p && cd /tmp/p
cp -r /w/ab arabic-text-1.0.0; cp -r /w/ah weblog-1.0.0
tar czf arabic-text-1.0.0.tar.gz arabic-text-1.0.0; tar czf weblog-1.0.0.tar.gz weblog-1.0.0
for n in arabic-text weblog; do
  octave-cli --norc --eval "pkg install $n-1.0.0.tar.gz; pkg load $n; pkg test $n; pkg describe -verbose $n" > /out/$n-$V.txt 2>&1
  echo "$V $n exit $? $(grep -E '^ *(PASS|FAIL)' /out/$n-$V.txt | tr -s ' ' | tr '\n' ' ') $(grep -cE '^warning|^error' /out/$n-$V.txt) warnings" >> /out/sum-$V.txt
done
case $V in 10.3.0|11.3.0)
  (apt-get update -qq; apt-get install -y -qq xvfb fonts-dejavu-core) > /dev/null 2>&1
  mkdir -p /out/pic; cp /w/draw.m .; xvfb-run -a octave --norc --no-gui draw.m "$V" > /out/draw-$V.txt 2>&1; echo "$V drawing exit $?" >> /out/sum-$V.txt;;
esac
