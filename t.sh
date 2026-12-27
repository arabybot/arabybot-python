O=$PWD/../out; R=$PWD; set +e; mkdir -p /tmp/w/f
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils libharfbuzz-bin imagemagick fonts-dejavu-core > /dev/null 2>&1
java -version 2>&1 | head -1; hb-view --version | head -1; pdftotext -v 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=$(ls -d /tmp/fop-2.12/fop)/fop; ls -la $FOP; chmod +x $FOP
cd $R; while IFS='|' read n p; do [ -n "$n" ] && curl -sSfL -o /tmp/w/f/$n.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/$p" || echo "no $n"; done < fonts.txt
python3 gen.py; cp /tmp/w/f/IBMPlexSansArabic.ttf IBMPlexSansArabic-Regular.ttf; cp /tmp/w/f/IBMPlexSansArabicBold.ttf IBMPlexSansArabic-Bold.ttf
one() { $FOP $4 -c ${3:-fop.xconf} -fo $1 -pdf /tmp/w/$2.pdf 2>&1 | grep -E 'WARN|SEVERE|Exception|ERROR' | sort | uniq -c | head -5 | cut -c1-260; pdftoppm -r 110 -png -singlefile /tmp/w/$2.pdf $O/$2; }
edge() { convert $O/$1.png -crop 24x1+68+318 +repage -colorspace Gray txt:- | tail -n +2 | sed -E 's/.*gray\(([0-9.]+).*/\1/' | cut -c1-4 | tr '\n' ' '; echo; }
sed -i 's/new File("fop.xconf")/new File("fop.xconf").getAbsoluteFile()/' ArabicPdf.java
echo "== region padding"; sed 's/<fo:region-body margin-bottom="14mm"/<fo:region-body margin-bottom="14mm" overflow="visible"/' invoice-ar.fo > a.fo; one a.fo vis; edge vis
echo "== body margin 1pt"; sed 's/<fo:region-body margin-bottom="14mm"/<fo:region-body margin="0 1pt 14mm 1pt"/' invoice-ar.fo > b.fo; one b.fo bm; edge bm
echo "== table 99"; sed 's/width="100%" border-collapse/width="173mm" border-collapse/' invoice-ar.fo > c.fo; one c.fo t99; edge t99
echo "== start-indent"; sed 's/<fo:table table-layout="fixed" width="100%"/<fo:table table-layout="fixed" width="100%" start-indent="0.5pt" end-indent="0.5pt"/' invoice-ar.fo > d.fo; one d.fo si; edge si
echo "== table margins 1mm"; sed 's/<fo:table table-layout="fixed" width="100%"/<fo:table table-layout="fixed" width="100%" margin="0 1mm"/' invoice-ar.fo > e.fo; one e.fo tm; edge tm
echo "== embed instead of RLM"; sed 's/&#x200F;(80 جم)/<fo:bidi-override direction="rtl" unicode-bidi="embed">(80 جم)<\/fo:bidi-override>/' invoice-ar.fo > g.fo; one g.fo emb
echo "== Java"; CP="/tmp/fop-2.12/fop/build/*:/tmp/fop-2.12/fop/lib/*"; java -cp "$CP" ArabicPdf.java 2>&1 | grep -vE 'INFO|processEvent' | tail -5; ls -la invoice-ar.pdf && cp invoice-ar.pdf $O/
python3 -m pip install -q fonttools --break-system-packages > /dev/null 2>&1; python3 - <<'P'
from fontTools.ttLib import TTFont
import glob,os
for f in sorted(glob.glob('/tmp/w/f/*.ttf')):
    t=TTFont(f,lazy=True); g=t['GSUB'].table
    print('LANG',os.path.basename(f)[:-4],{s.ScriptTag:[l.LangSysTag for l in s.Script.LangSysRecord]+(['+dflt'] if s.Script.DefaultLangSys else ['no dflt']) for s in g.ScriptList.ScriptRecord if s.ScriptTag in('arab','DFLT')})
P
echo "== FONTS"; while IFS='|' read n p; do [ -s /tmp/w/$n.fo ] && { echo "-- $n"; $FOP -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf 2>&1 | grep -vE 'Rendered page|^$|INFO' | sort | uniq -c | head -6 | cut -c1-260; }; done < fonts.txt
python3 cmp.py | cut -d'|' -f1; python3 found.py
echo "== NOLANG"; mkdir -p $O/plain; while IFS='|' read n p; do sed 's/ language="ar"//' /tmp/w/$n.fo > /tmp/w/x.fo; $FOP -c /tmp/w/all.xconf -fo /tmp/w/x.fo -pdf /tmp/w/$n.pdf > /dev/null 2>&1; done < fonts.txt; python3 cmp.py | cut -d'|' -f1; python3 found.py
while IFS='|' read n p; do pdftoppm -r 144 -png -singlefile -f 5 -l 5 /tmp/w/$n.pdf /tmp/w/pl-$n; convert /tmp/w/pl-$n.png -colorspace Gray -trim +repage -bordercolor white -border 6 $O/plain/$n.png; hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o /tmp/w/hh.png /tmp/w/f/$n.ttf "$(sed -n 5p lines.txt)"; convert /tmp/w/hh.png -background white -flatten -colorspace Gray -trim +repage -bordercolor white -border 6 $O/plain/ref-$n.png; done < fonts.txt
exit 0

echo "== STRIPS"; mkdir -p $O/strip; while IFS="|" read n p; do pdftoppm -r 144 -png -singlefile -f 5 -l 5 /tmp/w/$n.pdf /tmp/w/st-$n; convert /tmp/w/st-$n.png -colorspace Gray -trim +repage -bordercolor white -border 6 $O/strip/$n.png; done < fonts.txt
hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o $O/strip/ref-Amiri.png /tmp/w/f/Amiri.ttf "$(sed -n 5p lines.txt)"; hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o $O/strip/ref-ScheherazadeNew.png /tmp/w/f/ScheherazadeNew.ttf "$(sed -n 5p lines.txt)"
echo "== SHEETS"; mkdir -p /tmp/s; while IFS='|' read n p; do [ -s /tmp/w/$n.pdf ] || continue; for i in 1 2 3 4 5 6; do pdftoppm -r 72 -png -singlefile -f $i -l $i /tmp/w/$n.pdf /tmp/s/$n-$i; [ $i -lt 5 ] && { convert /tmp/w/$n-h$i.png -resize 50% /tmp/s/$n-h$i.png; }; convert /tmp/s/$n-$i.png -trim +repage /tmp/s/$n-$i.png; done
 convert -background white \( /tmp/s/$n-1.png /tmp/s/$n-2.png /tmp/s/$n-3.png /tmp/s/$n-4.png -bordercolor white -border 8x6 +append \) \( /tmp/s/$n-h1.png /tmp/s/$n-h2.png /tmp/s/$n-h3.png /tmp/s/$n-h4.png -bordercolor '#e6f2ff' -border 8x6 +append \) \( /tmp/s/$n-5.png /tmp/s/$n-6.png -bordercolor white -border 8x6 +append \) -append -bordercolor '#999' -border 1 -gravity NorthWest -font DejaVu-Sans -pointsize 13 -fill red -annotate +4+2 $n /tmp/s/S-$n.png; done < fonts.txt
i=0; ls /tmp/s/S-*.png | split -l 6 - /tmp/s/part; for f in /tmp/s/part*; do i=$((i+1)); convert $(cat $f) -append $O/sheet$i.png; done
cp fop.xconf invoice-ar.fo ArabicPdf.java $O/; ls -la $O
