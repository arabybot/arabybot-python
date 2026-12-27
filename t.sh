. ./common.sh; S=$O/s; F=$PWD/Amiri.ttf; sudo apt-get update >/dev/null 2>&1; export DEBIAN_FRONTEND=noninteractive; for q in poppler-utils php-gd php-mbstring php-xml ffmpeg gnuplot-nox graphviz r-base-core r-cran-ggplot2 r-cran-ragg r-cran-systemfonts pango1.0-tools libreoffice-calc; do sudo apt-get install -y --no-install-recommends $q >/dev/null 2>&1 || echo "no $q"; done
R1=$(printf '\u202b%s\u202c' "$T"); printf '%s' "$R1" > r.txt
composer require -q --no-interaction dompdf/dompdf khaled.alshamaa/ar-php 2>&1 | tail -2; for k in dompdf arphp_gd; do echo "-- $k"; php p.php $k 2>&1 | head -3 | cut -c1-200; done
echo "-- ffmpeg"; for x in t r; do ffmpeg -loglevel error -y -f lavfi -i color=white:s=1000x110 -vf "drawtext=fontfile=$F:textfile=$x.txt:fontsize=44:x=20:y=30:expansion=none" -frames:v 1 $S/ffmpeg_drawtext_$x.png 2>&1 | tail -1; done
printf '1\n00:00:00,000 --> 00:00:05,000\n%s\n' "$T" > s.srt; for x in 0 1 -1; do ffmpeg -loglevel error -y -f lavfi -i color=white:s=1000x160 -vf "subtitles=s.srt:fontsdir=$PWD:force_style='FontName=Amiri,FontSize=80,PrimaryColour=&H00000000,Outline=0,Shadow=0,Encoding=$x'" -frames:v 1 $S/ffmpeg_sub_enc$x.png 2>&1 | tail -1; done
shot(){ google-chrome --headless=new --no-sandbox --window-size=1000,${3:-220} --screenshot=$S/$2.png file://$PWD/$1 >/dev/null 2>&1; }
echo "-- gnuplot"; for x in t r; do X="$(cat $x.txt)"; gnuplot -e "set terminal svg size 1000,220 font 'Amiri,26'; set output 'g_$x.svg'; set title \"$X\"; unset key; unset tics; unset border; plot [0:1][0:1] 2 notitle" 2>&1 | tail -2; shot g_$x.svg gnuplot_svg_$x; printf 'digraph{node[fontname="Amiri",fontsize=22,shape=plain];a[label="%s"]}' "$X" > v.dot; dot -Tsvg v.dot -o v_$x.svg; shot v_$x.svg graphviz_svg_$x 120; done
for t in pngcairo png; do case $t in png) f="font '$F' 26";; *) f="font 'Amiri,26'";; esac; gnuplot -e "set terminal $t size 1000,220 $f; set output '$S/gnuplot_$t.png'; set title \"$T\"; unset key; unset tics; unset border; plot [0:1][0:1] 2 notitle"; done
echo "-- plantuml"; curl -sL -o pu.jar $(curl -sL https://api.github.com/repos/plantuml/plantuml/releases/latest | grep -oE 'https://[^"]*/plantuml-[0-9.]+\.jar' | head -1); printf '@startuml\nskinparam defaultFontName Amiri\nskinparam defaultFontSize 22\nrectangle "%s" as a\n@enduml\n' "$R1" > p.puml; java -Djava.awt.headless=true -jar pu.jar -charset UTF-8 -tsvg p.puml; shot p.svg plantuml_svg_r 120
echo "-- bokeh"; python3 -m venv v; v/bin/pip -q install bokeh 2>&1 | tail -1; v/bin/python b.py 2>&1 | tail -2
echo "-- R"; cat > r2.R <<'R'
t<-readLines("t.txt",encoding="UTF-8",warn=FALSE); O<-Sys.getenv("O"); library(ggplot2); for (q in c("ggplot2","ragg","systemfonts","textshaping")) cat(q,as.character(packageVersion(q)),"\n")
r<-paste0("\u202b",t,"\u202c")
for (n in c("t","r")) { l<-if(n=="t") t else r; g<-ggplot()+annotate("text",x=0,y=0,label=l,family="Amiri",size=12)+theme_void(); ragg::agg_png(file.path(O,paste0("s/r_ragg_",n,".png")),1000,110,res=96); print(g); invisible(dev.off()); png(file.path(O,paste0("s/r_cairo_",n,".png")),1000,110,type="cairo",res=96); print(g); invisible(dev.off()) }
R
timeout 200 Rscript r2.R 2>&1 | tail -6 | cut -c1-200
cp in/*.pdf $S/; cd $S; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls | tr '\n' ' '; true
