O=$PWD/../out; R=$PWD; set +e; mkdir -p /tmp/w/f
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils libharfbuzz-bin imagemagick fonts-dejavu-core > /dev/null 2>&1
java -version 2>&1 | head -1; hb-view --version | head -1; pdftotext -v 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=$(ls -d /tmp/fop-2.12/fop)/fop; ls -la $FOP; chmod +x $FOP
cd $R; while IFS='|' read n p; do [ -n "$n" ] && curl -sSfL -o /tmp/w/f/$n.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/$p" || echo "no $n"; done < fonts.txt
python3 gen.py; cp /tmp/w/f/IBMPlexSansArabic.ttf IBMPlexSansArabic-Regular.ttf; cp /tmp/w/f/IBMPlexSansArabicBold.ttf IBMPlexSansArabic-Bold.ttf
one() { $FOP $4 -c ${3:-fop.xconf} -fo $1 -pdf /tmp/w/$2.pdf 2>&1 | grep -E 'WARN|SEVERE|Exception|ERROR' | sort | uniq -c | head -5 | cut -c1-260; pdftoppm -r 110 -png -singlefile /tmp/w/$2.pdf $O/$2; }
echo "== INVOICE collapse"; one invoice-ar.fo collapse; pdffonts /tmp/w/collapse.pdf
echo "== INVOICE separate"; sed 's/ border-collapse="collapse"/ border-collapse="separate"/' invoice-ar.fo > sep.fo; one sep.fo separate; pdftotext -raw /tmp/w/separate.pdf - | head -30
echo "== inset table"; sed 's/<fo:table table-layout="fixed" width="100%"/<fo:table table-layout="fixed" width="100%" margin-left="0.5pt" margin-right="0.5pt"/' invoice-ar.fo > ins.fo; one ins.fo inset
echo "== after border on table"; sed 's/border-collapse="collapse"/border-collapse="collapse" border="0.5pt solid #8a99a5"/' invoice-ar.fo > bt.fo; one bt.fo btable
echo "== no writing mode"; sed 's/ writing-mode="rl-tb"//g' invoice-ar.fo > lr.fo; one lr.fo lr
echo "== nocs"; one invoice-ar.fo nocs fop.xconf -nocs
echo "== one Bold missing"; python3 -c "
s=open('fop.xconf').read(); i=s.index('        <font embed-url=\"IBMPlexSansArabic-Bold'); j=s.index('</font>',i)+8; open('nobold.xconf','w').write(s[:i]+s[j:])"; one invoice-ar.fo nobold nobold.xconf
echo "== Java"; CP="/tmp/fop-2.12/fop/build/*:/tmp/fop-2.12/fop/lib/*"; rm -f invoice-ar.pdf; java -cp "$CP" ArabicPdf.java 2>&1 | grep -vE 'INFO|processEvent' | tail -5; ls -la invoice-ar.pdf && cp invoice-ar.pdf $O/; ls /tmp/fop-2.12/fop/build /tmp/fop-2.12/fop/lib | tr '\n' ' '
echo "== VARIANTS"; for n in ScheherazadeNew Lateef Harmattan ReemKufi ArefRuqaa Amiri NotoNaskhArabic; do for v in none dflt ara; do case $v in none) sed 's/ language="ar"//' /tmp/w/$n.fo;; dflt) sed 's/ language="ar"/ language="none" script="arab"/' /tmp/w/$n.fo;; ara) sed 's/ language="ar"/ language="ara" script="arab"/' /tmp/w/$n.fo;; esac > /tmp/w/v.fo; $FOP -c /tmp/w/all.xconf -fo /tmp/w/v.fo -pdf /tmp/w/v-$n-$v.pdf > /tmp/w/v.log 2>&1; pdftoppm -r 60 -png -singlefile -f 5 -l 5 /tmp/w/v-$n-$v.pdf /tmp/w/v-$n-$v; done; convert /tmp/w/v-$n-none.png /tmp/w/v-$n-dflt.png /tmp/w/v-$n-ara.png -trim -bordercolor white -border 10x6 +append /tmp/w/vv-$n.png; done; convert /tmp/w/vv-*.png -append $O/variants.png
for n in ScheherazadeNew Lateef Harmattan ReemKufi ArefRuqaa Amiri; do echo "-- $n"; $FOP -d -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/dbg.pdf 2>&1 | grep -iE "typographic|GSUB|GPOS|constraint|unsupported|not yet|ignor" | sort | uniq -c | sort -rn | head -5 | cut -c1-250; done
pip install -q fonttools > /dev/null 2>&1; python3 - <<'P'
from fontTools.ttLib import TTFont
import glob,os
for f in sorted(glob.glob('/tmp/w/f/*.ttf')):
    t=TTFont(f,lazy=True); g=t['GSUB'].table; print(os.path.basename(f)[:-4],'v',round(t['head'].fontRevision,3),'glyphs',t['maxp'].numGlyphs,'var' if 'fvar' in t else 'static','types',sorted({(l.LookupType if l.LookupType!=7 else l.SubTable[0].ExtSubTable.LookupType) for l in g.LookupList.Lookup}),'ext' if any(l.LookupType==7 for l in g.LookupList.Lookup) else '', [s.ScriptTag for s in g.ScriptList.ScriptRecord], 'lic', (t['name'].getDebugName(14) or '')[:40])
P
echo "== FONTS"; while IFS='|' read n p; do [ -s /tmp/w/$n.fo ] && { echo "-- $n"; $FOP -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf 2>&1 | grep -vE 'Rendered page|^$|INFO' | sort | uniq -c | head -6 | cut -c1-260; }; done < fonts.txt
python3 cmp.py; python3 found.py
echo "== STRIPS"; mkdir -p $O/strip; while IFS="|" read n p; do pdftoppm -r 144 -png -singlefile -f 5 -l 5 /tmp/w/$n.pdf /tmp/w/st-$n; convert /tmp/w/st-$n.png -colorspace Gray -trim +repage -bordercolor white -border 6 $O/strip/$n.png; done < fonts.txt
hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o $O/strip/ref-Amiri.png /tmp/w/f/Amiri.ttf "$(sed -n 5p lines.txt)"; hb-view --font-size=72 --direction=rtl --script=arab --language=ar --margin=10 -O png -o $O/strip/ref-ScheherazadeNew.png /tmp/w/f/ScheherazadeNew.ttf "$(sed -n 5p lines.txt)"
echo "== SHEETS"; mkdir -p /tmp/s; while IFS='|' read n p; do [ -s /tmp/w/$n.pdf ] || continue; for i in 1 2 3 4 5 6; do pdftoppm -r 72 -png -singlefile -f $i -l $i /tmp/w/$n.pdf /tmp/s/$n-$i; [ $i -lt 5 ] && { convert /tmp/w/$n-h$i.png -resize 50% /tmp/s/$n-h$i.png; }; convert /tmp/s/$n-$i.png -trim +repage /tmp/s/$n-$i.png; done
 convert -background white \( /tmp/s/$n-1.png /tmp/s/$n-2.png /tmp/s/$n-3.png /tmp/s/$n-4.png -bordercolor white -border 8x6 +append \) \( /tmp/s/$n-h1.png /tmp/s/$n-h2.png /tmp/s/$n-h3.png /tmp/s/$n-h4.png -bordercolor '#e6f2ff' -border 8x6 +append \) \( /tmp/s/$n-5.png /tmp/s/$n-6.png -bordercolor white -border 8x6 +append \) -append -bordercolor '#999' -border 1 -gravity NorthWest -font DejaVu-Sans -pointsize 13 -fill red -annotate +4+2 $n /tmp/s/S-$n.png; done < fonts.txt
i=0; ls /tmp/s/S-*.png | split -l 6 - /tmp/s/part; for f in /tmp/s/part*; do i=$((i+1)); convert $(cat $f) -append $O/sheet$i.png; done
cp fop.xconf invoice-ar.fo ArabicPdf.java $O/; ls -la $O
