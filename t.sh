export O=$PWD/../out; mkdir -p $O/s; which magick; magick -version 2>/dev/null | head -4; choco install imagemagick -y --no-progress 2>&1 | tail -4; M=$(ls -d /c/Program\ Files/ImageMagick*/magick.exe | head -1); echo "$M"; "$M" -version
curl -sfL -o ar.ttf https://github.com/notofonts/notofonts.github.io/raw/main/fonts/NotoSansArabic/hinted/ttf/NotoSansArabic-Regular.ttf; ls -la ar.ttf
c="-background white -fill black -font ar.ttf -pointsize 40"
printf 'مرحبا بكم' > t1.txt; printf 'فاتورة رقم 125 بمبلغ 1,500 جنيه.' > t3.txt; printf 'أهلًا بكم في المعرض، الدخول مجاني من التاسعة صباحًا حتى العاشرة مساءً.' > t4.txt
"$M" $c label:"مرحبا بكم" $O/s/w-bash1.png; "$M" $c label:@t1.txt $O/s/w-file1.png; "$M" $c label:@t3.txt $O/s/w-file3n.png; "$M" $c -direction right-to-left label:@t3.txt $O/s/w-file3.png; "$M" $c -size 420x -direction right-to-left caption:@t4.txt $O/s/w-file4.png; "$M" -background white -size 420x -font "Segoe UI" -pointsize 30 pango:@t4.txt $O/s/w-pango.png
cat > a.ps1 <<'E'
$m=(Get-ChildItem "C:\Program Files\ImageMagick*\magick.exe")[0].FullName
& $m -background white -fill black -font ar.ttf -pointsize 40 label:"مرحبا بكم" ps1.png
& $m -background white -fill black -font arial.ttf -pointsize 40 -direction right-to-left label:"فاتورة رقم 125 بمبلغ 1,500 جنيه." ps3.png
E
pwsh -File a.ps1; mkdir p5; powershell -File a.ps1; ls *.png; cp ps1.png $O/s/w-psA1.png; cp ps3.png $O/s/w-psA3.png
printf '@echo off\r\nchcp 65001 >nul\r\n"%s" -background white -fill black -font ar.ttf -pointsize 40 label:"مرحبا بكم" cmd1.png\r\n' "$(cygpath -w "$M")" > b.cmd; cmd //c b.cmd; printf '@echo off\r\n"%s" -background white -fill black -font ar.ttf -pointsize 40 label:"مرحبا بكم" cmd0.png\r\n' "$(cygpath -w "$M")" > b0.cmd; cmd //c b0.cmd; cp cmd1.png $O/s/w-cmd65001.png; cp cmd0.png $O/s/w-cmd.png; ls $O/s
