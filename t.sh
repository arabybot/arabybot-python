. ./common.sh; sudo apt-get update >/dev/null 2>&1; export DEBIAN_FRONTEND=noninteractive
sudo apt-get install -y --no-install-recommends poppler-utils imagemagick graphicsmagick ffmpeg gnuplot-nox graphviz plantuml r-base-core librsvg2-bin inkscape octave texlive-xetex texlive-luatex texlive-lang-arabic libreoffice-writer libreoffice-calc pango1.0-tools groff ghostscript 2>&1 | grep -E '^E:' | head
S=$O/s; F=$PWD/Amiri.ttf; P="$W"
echo "-- imagemagick"; (magick -version || convert -version) 2>/dev/null | sed -n '1p;/Delegates/p' | cut -c1-240; convert -background white -fill black -font $F -pointsize 44 label:@t.txt $S/imagemagick.png 2>&1 | tail -1; convert -size 1000x110 xc:white -font $F -pointsize 44 -annotate +20+70 "$T" $S/imagemagick_annotate.png
echo "-- graphicsmagick"; gm version | head -1; gm convert -size 1000x110 xc:white -font $F -pointsize 44 -fill black -draw "text 20,70 '$T'" $S/graphicsmagick.png 2>&1 | tail -1
echo "-- ffmpeg"; ffmpeg -version | head -1 | cut -c1-80; ffmpeg -version | grep -oE 'enable-lib(harfbuzz|fribidi|freetype|ass)' | tr '\n' ' '; ffmpeg -loglevel error -y -f lavfi -i color=white:s=1000x110 -vf "drawtext=fontfile=$F:textfile=t.txt:fontsize=44:x=20:y=30:expansion=none" -frames:v 1 $S/ffmpeg_drawtext.png 2>&1 | tail -1
printf '1\n00:00:00,000 --> 00:00:05,000\n%s\n' "$T" > s.srt; ffmpeg -loglevel error -y -f lavfi -i color=gray:s=1000x160 -vf "subtitles=s.srt:fontsdir=$PWD:force_style='FontName=Amiri,FontSize=80'" -frames:v 1 $S/ffmpeg_subtitles.png 2>&1 | tail -1
echo "-- gnuplot"; gnuplot --version; for t in pngcairo png svg pdfcairo; do case $t in pngcairo) s="size 1000,220 font 'Amiri,26'"; e=png;; png) s="size 1000,220 font '$F' 26"; e=png;; svg) s="size 1000,220 font 'Amiri,26'"; e=svg;; pdfcairo) s="font 'Amiri,26'"; e=pdf;; esac; gnuplot -e "set terminal $t $s; set output '$S/gnuplot_$t.$e'; set title \"$T\"; unset key; plot x" 2>&1 | tail -2; done
echo "-- graphviz"; dot -V; printf 'digraph{node[fontname="Amiri",fontsize=22,shape=box];a[label="%s"]}' "$T" > g.dot; for x in png svg pdf; do dot -T$x g.dot -o $S/graphviz_$x.$x; done; dot -Tpng:gd g.dot -o $S/graphviz_gd.png 2>&1 | tail -1
echo "-- plantuml"; plantuml -version | head -1; printf '@startuml\nskinparam defaultFontName Amiri\nskinparam defaultFontSize 22\nrectangle "%s"\n@enduml\n' "$T" > p.puml; plantuml -charset UTF-8 -tpng p.puml && cp p.png $S/plantuml_png.png; plantuml -charset UTF-8 -tsvg p.puml && cp p.svg $S/plantuml_svg.svg
echo "-- R"; R --version | head -1; cat > r.R <<'R'
t<-readLines("t.txt",encoding="UTF-8",warn=FALSE); O<-Sys.getenv("O"); f<-function(){par(mar=c(0,0,0,0),family="Amiri");plot.new();text(.5,.5,t,cex=3)}
png(file.path(O,"s/r_png_cairo.png"),1000,110,type="cairo");f();dev.off(); try({png(file.path(O,"s/r_png_xlib.png"),1000,110,type="cairo-png");f();dev.off()}); cairo_pdf(file.path(O,"s/r_cairo_pdf.pdf"),9,1);f();dev.off(); try({pdf(file.path(O,"s/r_pdf.pdf"),9,1);par(mar=c(0,0,0,0));plot.new();text(.5,.5,t,cex=2);dev.off()})
R
Rscript r.R 2>&1 | tail -3 | cut -c1-200
echo "-- svg"; echo "<svg xmlns='http://www.w3.org/2000/svg' width='1000' height='110'><rect width='100%' height='100%' fill='#fff'/><text x='20' y='70' font-family='Amiri' font-size='44'>$T</text></svg>" > x.svg; rsvg-convert --version; rsvg-convert x.svg -o $S/rsvg.png; inkscape --version 2>/dev/null; inkscape x.svg -o $S/inkscape.png >/dev/null 2>&1
echo "-- octave"; octave --version | head -1; octave-cli --eval "t=fileread('t.txt'); graphics_toolkit('gnuplot'); f=figure('visible','off'); plot(1:3); title(t,'fontname','Amiri','fontsize',20); print(f,'$S/octave.png','-dpng','-S1000,300');" 2>&1 | tail -2 | cut -c1-200
echo "-- tex"; xelatex --version | head -1; printf '\\documentclass{article}\\usepackage[paperwidth=420pt,paperheight=60pt,margin=6pt]{geometry}\\usepackage{fontspec}\\setmainfont[Path=%s/]{Amiri.ttf}\\pagestyle{empty}\\begin{document}\\fontsize{22}{26}\\selectfont\\noindent %s\\end{document}' "$PWD" "$(sed 's/%/\\%/' t.txt)" > a.tex; for e in xelatex lualatex; do timeout 200 $e -interaction=batchmode -jobname=$e a.tex >/dev/null 2>&1; cp $e.pdf $S/${e}_plain.pdf; done
printf '\\documentclass{article}\\usepackage[paperwidth=420pt,paperheight=60pt,margin=6pt]{geometry}\\usepackage[bidi=default,arabic,provide=*]{babel}\\babelfont{rm}[Path=%s/]{Amiri.ttf}\\pagestyle{empty}\\begin{document}\\fontsize{22}{26}\\selectfont\\noindent %s\\end{document}' "$PWD" "$(sed 's/%/\\%/' t.txt)" > b.tex; for e in xelatex lualatex; do timeout 250 $e -interaction=batchmode -jobname=${e}b b.tex >/dev/null 2>&1; cp ${e}b.pdf $S/${e}_babel.pdf; done
echo "-- typst"; TV=$(curl -sL https://api.github.com/repos/typst/typst/releases/latest | grep -oE '"tag_name": "[^"]+' | cut -d'"' -f4); curl -sL https://github.com/typst/typst/releases/latest/download/typst-x86_64-unknown-linux-musl.tar.xz | tar xJ; ./typst*/typst --version; printf '#set page(width:420pt,height:60pt,margin:6pt)\n#set text(font:"Amiri",size:22pt)\n%s' "$T" > a.typ; ./typst*/typst compile --font-path . a.typ $S/typst.pdf 2>&1 | tail -2
echo "-- libreoffice"; soffice --version | head -1; echo "<meta charset=utf-8><p dir=rtl style='font:22pt Amiri'>$T" > lo.html; timeout 120 soffice --headless --convert-to pdf:writer_web_pdf_Export --outdir . lo.html >/dev/null 2>&1; cp lo.pdf $S/libreoffice.pdf
echo "-- pango"; pango-view --version | head -1; pango-view --font="Amiri 33" -q -o $S/pango.png t.txt 2>&1 | tail -1
echo "-- with the documented direction"
convert -background white -fill black -font $F -pointsize 44 -direction right-to-left label:@t.txt $S/rtl_imagemagick.png 2>&1 | tail -1
convert -size 1000x110 xc:white -font $F -pointsize 44 -direction right-to-left -gravity East -annotate +20+0 "$T" $S/rtl_imagemagick_annotate.png
echo "<svg xmlns='http://www.w3.org/2000/svg' width='1000' height='110'><rect width='100%' height='100%' fill='#fff'/><text x='980' y='70' direction='rtl' font-family='Amiri' font-size='44'>$T</text></svg>" > y.svg; rsvg-convert y.svg -o $S/rtl_rsvg.png; inkscape y.svg -o $S/rtl_inkscape.png >/dev/null 2>&1
ffmpeg -h filter=drawtext 2>/dev/null | grep -iE 'shap|dir|align' | head
R -q -e 'r<-"https://cloud.r-project.org"; install.packages(c("ragg","ggplot2","showtext"),repos=r)' > rinst.log 2>&1; tail -2 rinst.log | cut -c1-200
cat > r2.R <<'R'
t<-readLines("t.txt",encoding="UTF-8",warn=FALSE); O<-Sys.getenv("O"); library(ggplot2); cat("ggplot2",as.character(packageVersion("ggplot2")),"ragg",as.character(packageVersion("ragg")),"\n")
g<-ggplot()+annotate("text",x=0,y=0,label=t,family="Amiri",size=12)+theme_void()
ragg::agg_png(file.path(O,"s/r_ragg.png"),1000,110,res=96); print(g); dev.off(); png(file.path(O,"s/r_ggplot_cairo.png"),1000,110,type="cairo",res=96); print(g); dev.off()
library(showtext); font_add("am","Amiri.ttf"); showtext_auto(); png(file.path(O,"s/r_showtext.png"),1000,110); par(mar=c(0,0,0,0),family="am"); plot.new(); text(.5,.5,t,cex=3); dev.off()
R
timeout 200 Rscript r2.R 2>&1 | tail -4 | cut -c1-200
echo "-- chrome svg"; for f in $S/*.svg; do google-chrome --headless=new --no-sandbox --window-size=1000,240 --screenshot=${f%.svg}_inchrome.png file://$f >/dev/null 2>&1; done
cd $S; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls | tr '\n' ' '; true
