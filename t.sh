O=$PWD/../out; R=$PWD; set +e
sudo apt-get update -qq > /dev/null; sudo apt-get install -y -qq poppler-utils imagemagick zip > /dev/null 2>&1
java -version 2>&1 | head -1
cd /tmp; curl -sSfLO https://archive.apache.org/dist/xmlgraphics/fop/binaries/fop-2.12-bin.tar.gz; tar xf fop-2.12-bin.tar.gz; FOP=/tmp/fop-2.12/fop/fop; chmod +x $FOP
cd $R; mkdir -p pkg/fonts; G=https://raw.githubusercontent.com/google/fonts/main/ofl
while IFS='|' read o p d; do curl -sSfL -o "pkg/fonts/$o" "$G/$d/$p" || echo "no $o"; curl -sSfL -o "pkg/fonts/OFL-$d.txt" "$G/$d/OFL.txt" || echo "no licence $d"; done < list.txt
python3 gen.py; \cp -f default-language-system.patch pkg/; ls -la pkg/fonts
CP="/tmp/fop-2.12/fop/build/*:/tmp/fop-2.12/fop/lib/*"
cd pkg; $FOP -c fop.xconf -fo test.fo -pdf fop-2.12.pdf 2>&1 | grep -vE 'Rendered|^$' | sort | uniq -c | head -12 | cut -c1-300
mkdir -p /tmp/cls; javac -nowarn -d /tmp/cls -cp "$CP" $R/GlyphTable.java 2>&1 | tail -3
java -cp "/tmp/cls:$CP" org.apache.fop.cli.Main -c fop.xconf -fo test.fo -pdf fop-2.12-with-patch.pdf 2>&1 | grep -E 'SEVERE|Exception' | head -3
cd $R; for v in fop-2.12 fop-2.12-with-patch; do pdftoppm -r 60 -png pkg/$v.pdf /tmp/$v; convert /tmp/$v-?.png -background white +append $O/$v.png; for i in 1 2 3 4 5 6 7 8; do pdftoppm -r 100 -png -f $i -l $i -singlefile pkg/$v.pdf /tmp/z; H=$(identify -format %h /tmp/z.png); convert /tmp/z.png -crop x$((H*44/100))+0+$((H*13/100)) +repage -trim +repage /tmp/a.png; echo "$v page $i $(identify -format '%wx%h' /tmp/z.png)"; done; done
\cp -r pkg $O/pkg; ls -la pkg
true
