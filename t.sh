O=$PWD/../out; R=$PWD; set +e; mkdir -p /tmp/w/f
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils libharfbuzz-bin imagemagick fonts-dejavu-core > /dev/null 2>&1
java -version 2>&1 | head -1; hb-view --version | head -1; pdftotext -v 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=$(ls -d /tmp/fop-2.12/fop)/fop; ls -la $FOP; chmod +x $FOP
cd $R; while IFS='|' read n p; do [ -n "$n" ] && curl -sSfL -o /tmp/w/f/$n.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/$p" || echo "no $n"; done < fonts.txt
python3 gen.py; cp /tmp/w/f/IBMPlexSansArabic.ttf IBMPlexSansArabic-Regular.ttf; cp /tmp/w/f/IBMPlexSansArabicBold.ttf IBMPlexSansArabic-Bold.ttf
one() { $FOP $4 -c ${3:-fop.xconf} -fo $1 -pdf /tmp/w/$2.pdf 2>&1 | grep -E 'WARN|SEVERE|Exception|ERROR' | sort | uniq -c | head -5 | cut -c1-260; pdftoppm -r 110 -png -singlefile /tmp/w/$2.pdf $O/$2; }
echo "== FONTS"; while IFS='|' read n p; do [ -s /tmp/w/$n.fo ] && { echo "-- $n"; $FOP -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf 2>&1 | grep -vE 'Rendered page|^$|INFO' | sort | uniq -c | head -6 | cut -c1-260; }; done < fonts.txt
python3 cmp.py | cut -d'|' -f1; python3 found.py
sed 's/ language="ar"//' /tmp/w/ScheherazadeNew.fo > /dev/null
mkdir -p $O/lang $O/line3 $O/line5 $O/ref; for n in ScheherazadeNew Lateef Harmattan ArefRuqaa Almarai; do pdftoppm -r 144 -png -singlefile -f 5 -l 5 /tmp/w/$n.pdf /tmp/w/l-$n; convert /tmp/w/l-$n.png -colorspace Gray -trim +repage $O/lang/$n.png; done
while IFS='|' read n p; do sed 's/ language="ar"//' /tmp/w/$n.fo > /tmp/w/x.fo; $FOP -c /tmp/w/all.xconf -fo /tmp/w/x.fo -pdf /tmp/w/$n.pdf > /dev/null 2>&1; for i in 2 3 5; do pdftoppm -r 144 -png -singlefile -f $i -l $i /tmp/w/$n.pdf /tmp/w/z; mkdir -p $O/line$i; convert /tmp/w/z.png -colorspace Gray -trim +repage $O/line$i/$n.png; hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o /tmp/w/hh.png /tmp/w/f/$n.ttf "$(sed -n ${i}p lines.txt)"; convert /tmp/w/hh.png -background white -flatten -colorspace Gray -trim +repage $O/ref/$n-$i.png; done; done < fonts.txt
npm i --silent pdfjs-dist > /dev/null 2>&1; node pj.mjs
exit 0
