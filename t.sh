O=$PWD/../out; R=$PWD; set +e; mkdir -p /tmp/w/f
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils libharfbuzz-bin imagemagick fonts-dejavu-core > /dev/null 2>&1
java -version 2>&1 | head -1; hb-view --version | head -1; pdftotext -v 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=$(ls -d /tmp/fop-2.12/fop)/fop; ls -la $FOP; chmod +x $FOP
cd $R; while IFS='|' read n p; do [ -n "$n" ] && curl -sSfL -o /tmp/w/f/$n.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/$p" || echo "no $n"; done < fonts.txt
python3 gen.py; cp /tmp/w/f/Amiri.ttf Amiri-Regular.ttf; cp /tmp/w/f/AmiriBold.ttf Amiri-Bold.ttf
echo "== INVOICE"; $FOP -c fop.xconf -fo invoice-ar.fo -pdf $O/invoice-ar.pdf 2>&1 | tail -8; pdffonts $O/invoice-ar.pdf; pdftotext -layout $O/invoice-ar.pdf - ; pdftoppm -r 110 -png -singlefile $O/invoice-ar.pdf $O/invoice
echo "== NO COMPLEX SCRIPTS"; $FOP -nocs -c fop.xconf -fo invoice-ar.fo -pdf /tmp/w/nocs.pdf 2>&1 | tail -5; pdftoppm -r 110 -png -singlefile /tmp/w/nocs.pdf $O/nocs
echo "== NO FONT"; sed 's/font-family="Amiri"/font-family="Helvetica"/' invoice-ar.fo > /tmp/w/nofont.fo; $FOP -fo /tmp/w/nofont.fo -pdf /tmp/w/nofont.pdf 2>&1 | tail -8 | cut -c1-300; pdftoppm -r 110 -png -singlefile /tmp/w/nofont.pdf $O/nofont
echo "== NO WRITING MODE"; sed 's/ writing-mode="rl-tb"//g' invoice-ar.fo > /tmp/w/lr.fo; $FOP -c fop.xconf -fo /tmp/w/lr.fo -pdf /tmp/w/lr.pdf 2>&1 | tail -3; pdftoppm -r 110 -png -singlefile /tmp/w/lr.pdf $O/lr
echo "== NO BOLD FILE"; grep -v -A3 'Amiri-Bold' fop.xconf > /dev/null; python3 - <<'P'
s=open('fop.xconf').read(); i=s.index('        <font embed-url="Amiri-Bold'); j=s.index('</font>',i)+8; open('/tmp/w/nobold.xconf','w').write(s[:i]+s[j:].lstrip('\n')); 
P
cp /tmp/w/nobold.xconf nobold.xconf; $FOP -c nobold.xconf -fo invoice-ar.fo -pdf /tmp/w/nobold.pdf 2>&1 | tail -4 | cut -c1-300
echo "== PDF/A"; $FOP -c fop.xconf -fo invoice-ar.fo -pdfprofile PDF/A-1b -pdf /tmp/w/pdfa.pdf 2>&1 | tail -4 | cut -c1-300; ls -la /tmp/w/pdfa.pdf
echo "== FONTS"; while IFS='|' read n p; do [ -s /tmp/w/$n.fo ] && { echo "-- $n"; $FOP -c /tmp/w/all.xconf -fo /tmp/w/$n.fo -pdf /tmp/w/$n.pdf 2>&1 | grep -vE 'Rendered page|^$|INFO' | sort | uniq -c | head -6 | cut -c1-260; }; done < fonts.txt
python3 cmp.py
echo "== SHEETS"; mkdir -p /tmp/s; while IFS='|' read n p; do [ -s /tmp/w/$n.pdf ] || continue; for i in 1 2 3 4 5 6; do pdftoppm -r 72 -png -singlefile -f $i -l $i /tmp/w/$n.pdf /tmp/s/$n-$i; [ $i -lt 5 ] && { convert /tmp/w/$n-h$i.png -resize 50% /tmp/s/$n-h$i.png; }; convert /tmp/s/$n-$i.png -trim +repage /tmp/s/$n-$i.png; done
 convert -background white \( /tmp/s/$n-1.png /tmp/s/$n-2.png /tmp/s/$n-3.png /tmp/s/$n-4.png -bordercolor white -border 8x6 +append \) \( /tmp/s/$n-h1.png /tmp/s/$n-h2.png /tmp/s/$n-h3.png /tmp/s/$n-h4.png -bordercolor '#e6f2ff' -border 8x6 +append \) \( /tmp/s/$n-5.png /tmp/s/$n-6.png -bordercolor white -border 8x6 +append \) -append -bordercolor '#999' -border 1 -gravity NorthWest -font DejaVu-Sans -pointsize 13 -fill red -annotate +4+2 $n /tmp/s/S-$n.png; done < fonts.txt
i=0; ls /tmp/s/S-*.png | split -l 6 - /tmp/s/part; for f in /tmp/s/part*; do i=$((i+1)); convert $(cat $f) -append $O/sheet$i.png; done
cp fop.xconf invoice-ar.fo $O/; ls -la $O
