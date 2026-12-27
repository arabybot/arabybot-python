O=$PWD/../out; R=$PWD; set +e; mkdir -p /tmp/w/f
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils libharfbuzz-bin imagemagick fonts-dejavu-core > /dev/null 2>&1
java -version 2>&1 | head -1; hb-view --version | head -1; pdftotext -v 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=$(ls -d /tmp/fop-2.12/fop)/fop; ls -la $FOP; chmod +x $FOP
cd $R; while IFS='|' read n p; do [ -n "$n" ] && curl -sSfL -o /tmp/w/f/$n.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/$p" || echo "no $n"; done < fonts.txt
python3 gen.py; cp /tmp/w/f/IBMPlexSansArabic.ttf IBMPlexSansArabic-Regular.ttf; cp /tmp/w/f/IBMPlexSansArabicBold.ttf IBMPlexSansArabic-Bold.ttf
one() { $FOP $4 -c ${3:-fop.xconf} -fo $1 -pdf /tmp/w/$2.pdf 2>&1 | grep -E 'WARN|SEVERE|Exception|ERROR' | sort | uniq -c | head -5 | cut -c1-260; pdftoppm -r 110 -png -singlefile /tmp/w/$2.pdf $O/$2; }
echo "== FONTS"; while IFS='|' read n p; do [ -s /tmp/w/$n.fo ] && { echo "-- $n"; $FOP -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf 2>&1 | grep -vE 'Rendered page|^$|INFO' | sort | uniq -c | head -6 | cut -c1-260; }; done < fonts.txt

echo "== BEFORE"; python3 cmp.py | cut -d'|' -f1
echo "== PATCHED"; mkdir -p /tmp/cls; javac -nowarn -d /tmp/cls -cp "/tmp/fop-2.12/fop/build/*:/tmp/fop-2.12/fop/lib/*" GlyphTable.java 2>&1 | tail -5; ls /tmp/cls/org/apache/fop/complexscripts/fonts | head -3
while IFS='|' read n p; do java -cp "/tmp/cls:/tmp/fop-2.12/fop/build/*:/tmp/fop-2.12/fop/lib/*" org.apache.fop.cli.Main -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf > /tmp/w/log 2>&1 || tail -2 /tmp/w/log; pdftoppm -r 144 -png -singlefile -f 5 -l 5 /tmp/w/$n.pdf /tmp/w/z; mkdir -p $O/fixed; convert /tmp/w/z.png -colorspace Gray -trim +repage $O/fixed/$n.png; done < fonts.txt
python3 cmp.py | cut -d'|' -f1
exit 0
